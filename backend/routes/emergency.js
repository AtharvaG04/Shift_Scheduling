const express = require('express');
const { body, validationResult } = require('express-validator');
const Emergency = require('../models/Emergency');
const Nurse = require('../models/Nurse');
const Ward = require('../models/Ward');
const Schedule = require('../models/Schedule');
const { protect, adminOrSupervisor } = require('../middleware/auth');

const router = express.Router();

// Emergency assignment algorithm
const findBestNurseForEmergency = async (wardId, requiredSpecializations = [], priority = 'medium') => {
  try {
    // Build query for available nurses
    let query = {
      isAvailableForEmergency: true,
      isActive: true,
      canWorkMoreHours: true
    };

    // If specific ward, prioritize nurses from that ward
    if (wardId) {
      query.currentWard = wardId;
    }

    // If specializations required, filter by them
    if (requiredSpecializations.length > 0) {
      query.specializations = { $in: requiredSpecializations };
    }

    let nurses = await Nurse.find(query)
      .populate('user', 'profile')
      .populate('currentWard', 'name department');

    // If no nurses found in specific ward, expand search
    if (nurses.length === 0 && wardId) {
      delete query.currentWard;
      nurses = await Nurse.find(query)
        .populate('user', 'profile')
        .populate('currentWard', 'name department');
    }

    if (nurses.length === 0) {
      return null;
    }

    // Check current availability (not already assigned to emergency or current shift)
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    const availableNurses = [];
    
    for (const nurse of nurses) {
      // Check if nurse has current emergency assignment
      const currentEmergency = await Emergency.findOne({
        assignedNurse: nurse._id,
        status: { $in: ['assigned', 'in-progress'] }
      });

      if (currentEmergency) continue;

      // Check if nurse is currently on shift
      const currentShift = await Schedule.findOne({
        nurse: nurse._id,
        date: today,
        status: { $in: ['confirmed', 'in-progress'] }
      });

      // If nurse is on shift, they're available for emergency
      // If not on shift, check if they can be called in
      availableNurses.push({
        nurse,
        onCurrentShift: !!currentShift,
        experienceScore: nurse.experienceScore
      });
    }

    if (availableNurses.length === 0) {
      return null;
    }

    // Sort by experience score and current shift status
    availableNurses.sort((a, b) => {
      // Prioritize nurses already on shift for critical emergencies
      if (priority === 'critical') {
        if (a.onCurrentShift && !b.onCurrentShift) return -1;
        if (!a.onCurrentShift && b.onCurrentShift) return 1;
      }
      
      // Then by experience score
      return b.experienceScore - a.experienceScore;
    });

    return availableNurses[0].nurse;
  } catch (error) {
    console.error('Error finding best nurse:', error);
    return null;
  }
};

// @route   GET /api/emergency
// @desc    Get all emergencies
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { status, priority, ward, page = 1, limit = 20 } = req.query;
    
    let query = {};
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (ward) query.ward = ward;

    const emergencies = await Emergency.find(query)
      .populate('ward', 'name department location')
      .populate('assignedNurse', 'user employeeId experience')
      .populate({
        path: 'assignedNurse',
        populate: {
          path: 'user',
          select: 'profile'
        }
      })
      .populate('reportedBy', 'profile')
      .populate('assignedBy', 'profile')
      .sort({ priority: 1, createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Emergency.countDocuments(query);

    res.json({
      success: true,
      data: emergencies,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (error) {
    console.error('Get emergencies error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/emergency
// @desc    Create new emergency and auto-assign nurse
// @access  Private
router.post('/', protect, [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('ward').isMongoId().withMessage('Valid ward ID is required'),
  body('priority').isIn(['low', 'medium', 'high', 'critical']).withMessage('Valid priority is required'),
  body('estimatedDuration').isFloat({ min: 0.5, max: 24 }).withMessage('Valid estimated duration is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      title,
      description,
      ward,
      priority,
      requiredSpecializations,
      estimatedDuration,
      patientInfo,
      notes
    } = req.body;

    // Verify ward exists
    const wardDoc = await Ward.findById(ward);
    if (!wardDoc) {
      return res.status(400).json({ message: 'Ward not found' });
    }

    // Create emergency
    const emergency = new Emergency({
      title,
      description,
      ward,
      priority,
      requiredSpecializations: requiredSpecializations || [],
      estimatedDuration,
      patientInfo,
      reportedBy: req.user._id
    });

    // Add initial note if provided
    if (notes) {
      emergency.notes.push({
        content: notes,
        addedBy: req.user._id
      });
    }

    await emergency.save();

    // Auto-assign best available nurse
    const bestNurse = await findBestNurseForEmergency(
      ward, 
      requiredSpecializations || [], 
      priority
    );

    if (bestNurse) {
      emergency.assignedNurse = bestNurse._id;
      emergency.status = 'assigned';
      emergency.assignedAt = new Date();
      emergency.assignedBy = req.user._id;
      await emergency.save();

      // Create emergency schedule entry
      const emergencySchedule = new Schedule({
        nurse: bestNurse._id,
        ward: ward,
        date: new Date(),
        shift: getCurrentShift(),
        startTime: new Date().toTimeString().slice(0, 5),
        endTime: getEndTime(estimatedDuration),
        status: 'confirmed',
        isEmergencyAssignment: true,
        emergencyDetails: {
          assignedAt: new Date(),
          reason: title,
          priority: priority
        },
        notes: `Emergency assignment: ${title}`,
        createdBy: req.user._id
      });

      await emergencySchedule.save();
    }

    // Populate and return
    const populatedEmergency = await Emergency.findById(emergency._id)
      .populate('ward', 'name department location')
      .populate('assignedNurse', 'user employeeId experience')
      .populate({
        path: 'assignedNurse',
        populate: {
          path: 'user',
          select: 'profile'
        }
      })
      .populate('reportedBy', 'profile')
      .populate('assignedBy', 'profile');

    res.status(201).json({
      success: true,
      message: bestNurse ? 'Emergency created and nurse assigned' : 'Emergency created, no available nurse found',
      data: populatedEmergency
    });
  } catch (error) {
    console.error('Create emergency error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/emergency/:id/assign
// @desc    Manually assign nurse to emergency
// @access  Private (Admin/Supervisor)
router.put('/:id/assign', protect, adminOrSupervisor, [
  body('nurseId').isMongoId().withMessage('Valid nurse ID is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { nurseId } = req.body;
    
    const emergency = await Emergency.findById(req.params.id);
    if (!emergency) {
      return res.status(404).json({ message: 'Emergency not found' });
    }

    if (emergency.status === 'resolved' || emergency.status === 'cancelled') {
      return res.status(400).json({ message: 'Cannot assign nurse to resolved or cancelled emergency' });
    }

    // Verify nurse exists and is available
    const nurse = await Nurse.findById(nurseId);
    if (!nurse || !nurse.isActive || !nurse.isAvailableForEmergency) {
      return res.status(400).json({ message: 'Nurse not available for emergency assignment' });
    }

    // Check if nurse is already assigned to another emergency
    const existingAssignment = await Emergency.findOne({
      assignedNurse: nurseId,
      status: { $in: ['assigned', 'in-progress'] }
    });

    if (existingAssignment) {
      return res.status(400).json({ message: 'Nurse is already assigned to another emergency' });
    }

    // Assign nurse
    emergency.assignedNurse = nurseId;
    emergency.status = 'assigned';
    emergency.assignedAt = new Date();
    emergency.assignedBy = req.user._id;
    await emergency.save();

    const populatedEmergency = await Emergency.findById(emergency._id)
      .populate('ward', 'name department location')
      .populate('assignedNurse', 'user employeeId experience')
      .populate({
        path: 'assignedNurse',
        populate: {
          path: 'user',
          select: 'profile'
        }
      })
      .populate('assignedBy', 'profile');

    res.json({
      success: true,
      message: 'Nurse assigned successfully',
      data: populatedEmergency
    });
  } catch (error) {
    console.error('Assign nurse error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/emergency/:id/status
// @desc    Update emergency status
// @access  Private
router.put('/:id/status', protect, [
  body('status').isIn(['open', 'assigned', 'in-progress', 'resolved', 'cancelled']).withMessage('Valid status is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, actualDuration, notes } = req.body;
    
    const emergency = await Emergency.findById(req.params.id);
    if (!emergency) {
      return res.status(404).json({ message: 'Emergency not found' });
    }

    // Check permissions - nurses can only update their own assignments
    if (req.user.role === 'nurse') {
      const nurse = await Nurse.findOne({ user: req.user._id });
      if (!nurse || !emergency.assignedNurse || emergency.assignedNurse.toString() !== nurse._id.toString()) {
        return res.status(403).json({ message: 'You can only update your own emergency assignments' });
      }
    }

    emergency.status = status;
    
    if (status === 'resolved') {
      emergency.resolvedAt = new Date();
      if (actualDuration) {
        emergency.actualDuration = actualDuration;
      }
    }

    if (notes) {
      emergency.notes.push({
        content: notes,
        addedBy: req.user._id
      });
    }

    await emergency.save();

    const populatedEmergency = await Emergency.findById(emergency._id)
      .populate('ward', 'name department location')
      .populate('assignedNurse', 'user employeeId experience')
      .populate({
        path: 'assignedNurse',
        populate: {
          path: 'user',
          select: 'profile'
        }
      });

    res.json({
      success: true,
      message: 'Emergency status updated successfully',
      data: populatedEmergency
    });
  } catch (error) {
    console.error('Update emergency status error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/emergency/dashboard
// @desc    Get emergency dashboard data
// @access  Private
router.get('/dashboard', protect, async (req, res) => {
  try {
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    // Current active emergencies
    const activeEmergencies = await Emergency.find({
      status: { $in: ['open', 'assigned', 'in-progress'] }
    })
    .populate('ward', 'name department')
    .populate('assignedNurse', 'user employeeId')
    .populate({
      path: 'assignedNurse',
      populate: {
        path: 'user',
        select: 'profile'
      }
    })
    .sort({ priority: 1, createdAt: 1 });

    // Today's emergencies
    const todayEmergencies = await Emergency.find({
      createdAt: { $gte: startOfDay, $lte: endOfDay }
    });

    // Statistics
    const stats = {
      active: activeEmergencies.length,
      critical: activeEmergencies.filter(e => e.priority === 'critical').length,
      high: activeEmergencies.filter(e => e.priority === 'high').length,
      overdue: activeEmergencies.filter(e => e.isOverdue).length,
      todayTotal: todayEmergencies.length,
      todayResolved: todayEmergencies.filter(e => e.status === 'resolved').length
    };

    // Response time analytics (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentEmergencies = await Emergency.find({
      createdAt: { $gte: thirtyDaysAgo },
      status: { $in: ['assigned', 'in-progress', 'resolved'] }
    });

    const avgResponseTime = recentEmergencies.reduce((sum, e) => {
      return sum + (e.responseTime || 0);
    }, 0) / recentEmergencies.length || 0;

    res.json({
      success: true,
      data: {
        stats: {
          ...stats,
          avgResponseTime: Math.round(avgResponseTime * 100) / 100
        },
        activeEmergencies: activeEmergencies.slice(0, 10),
        recentEmergencies: todayEmergencies.slice(0, 5)
      }
    });
  } catch (error) {
    console.error('Get emergency dashboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper functions
const getCurrentShift = () => {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 14) return 'morning';
  if (hour >= 14 && hour < 22) return 'afternoon';
  return 'night';
};

const getEndTime = (duration) => {
  const now = new Date();
  const endTime = new Date(now.getTime() + duration * 60 * 60 * 1000);
  return endTime.toTimeString().slice(0, 5);
};

module.exports = router;
