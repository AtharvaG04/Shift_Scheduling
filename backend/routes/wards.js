const express = require('express');
const { body, validationResult } = require('express-validator');
const Ward = require('../models/Ward');
const Nurse = require('../models/Nurse');
const Schedule = require('../models/Schedule');
const { protect, adminOrSupervisor } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/wards
// @desc    Get all wards
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { department, isActive = true } = req.query;
    
    let query = {};
    if (department) query.department = department;
    if (isActive !== undefined) query.isActive = isActive === 'true';

    const wards = await Ward.find(query).sort({ department: 1, name: 1 });

    // Get nurse count for each ward
    const wardsWithNurseCount = await Promise.all(
      wards.map(async (ward) => {
        const nurseCount = await Nurse.countDocuments({ 
          currentWard: ward._id, 
          isActive: true 
        });
        return {
          ...ward.toJSON(),
          nurseCount
        };
      })
    );

    res.json({
      success: true,
      data: wardsWithNurseCount
    });
  } catch (error) {
    console.error('Get wards error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/wards/:id
// @desc    Get ward by ID
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const ward = await Ward.findById(req.params.id);
    
    if (!ward) {
      return res.status(404).json({ message: 'Ward not found' });
    }

    // Get nurses assigned to this ward
    const nurses = await Nurse.find({ 
      currentWard: ward._id, 
      isActive: true 
    }).populate('user', 'profile email');

    // Get current schedules for this ward
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    const todaySchedules = await Schedule.find({
      ward: ward._id,
      date: { $gte: startOfDay, $lte: endOfDay },
      status: { $in: ['scheduled', 'confirmed', 'in-progress'] }
    }).populate('nurse', 'user employeeId')
      .populate({
        path: 'nurse',
        populate: {
          path: 'user',
          select: 'profile'
        }
      });

    res.json({
      success: true,
      data: {
        ...ward.toJSON(),
        nurses,
        todaySchedules,
        nurseCount: nurses.length
      }
    });
  } catch (error) {
    console.error('Get ward error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/wards
// @desc    Create new ward
// @access  Private (Admin/Supervisor)
router.post('/', protect, adminOrSupervisor, [
  body('name').trim().notEmpty().withMessage('Ward name is required'),
  body('department').isIn([
    'Emergency', 'ICU', 'Cardiology', 'Pediatrics', 'Surgery',
    'Maternity', 'Oncology', 'Neurology', 'Orthopedics', 'General Medicine'
  ]).withMessage('Invalid department'),
  body('capacity').isInt({ min: 1 }).withMessage('Capacity must be at least 1'),
  body('requiredNurses.morning').isInt({ min: 1 }),
  body('requiredNurses.afternoon').isInt({ min: 1 }),
  body('requiredNurses.night').isInt({ min: 1 }),
  body('location.floor').isInt({ min: 1 }),
  body('location.wing').trim().notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      name,
      description,
      department,
      capacity,
      requiredNurses,
      specialRequirements,
      location
    } = req.body;

    // Check if ward name already exists
    const existingWard = await Ward.findOne({ name });
    if (existingWard) {
      return res.status(400).json({ message: 'Ward with this name already exists' });
    }

    const ward = new Ward({
      name,
      description,
      department,
      capacity,
      requiredNurses,
      specialRequirements: specialRequirements || [],
      location
    });

    await ward.save();

    res.status(201).json({
      success: true,
      message: 'Ward created successfully',
      data: ward
    });
  } catch (error) {
    console.error('Create ward error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/wards/:id
// @desc    Update ward
// @access  Private (Admin/Supervisor)
router.put('/:id', protect, adminOrSupervisor, [
  body('name').optional().trim().notEmpty(),
  body('department').optional().isIn([
    'Emergency', 'ICU', 'Cardiology', 'Pediatrics', 'Surgery',
    'Maternity', 'Oncology', 'Neurology', 'Orthopedics', 'General Medicine'
  ]),
  body('capacity').optional().isInt({ min: 1 }),
  body('currentOccupancy').optional().isInt({ min: 0 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const ward = await Ward.findById(req.params.id);
    if (!ward) {
      return res.status(404).json({ message: 'Ward not found' });
    }

    const {
      name,
      description,
      department,
      capacity,
      currentOccupancy,
      requiredNurses,
      specialRequirements,
      location,
      isActive
    } = req.body;

    // Check if new name conflicts with existing ward
    if (name && name !== ward.name) {
      const existingWard = await Ward.findOne({ name });
      if (existingWard) {
        return res.status(400).json({ message: 'Ward with this name already exists' });
      }
    }

    // Update fields
    if (name) ward.name = name;
    if (description !== undefined) ward.description = description;
    if (department) ward.department = department;
    if (capacity) ward.capacity = capacity;
    if (currentOccupancy !== undefined) ward.currentOccupancy = currentOccupancy;
    if (requiredNurses) ward.requiredNurses = { ...ward.requiredNurses, ...requiredNurses };
    if (specialRequirements) ward.specialRequirements = specialRequirements;
    if (location) ward.location = { ...ward.location, ...location };
    if (isActive !== undefined) ward.isActive = isActive;

    await ward.save();

    res.json({
      success: true,
      message: 'Ward updated successfully',
      data: ward
    });
  } catch (error) {
    console.error('Update ward error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/wards/:id
// @desc    Delete ward (soft delete)
// @access  Private (Admin/Supervisor)
router.delete('/:id', protect, adminOrSupervisor, async (req, res) => {
  try {
    const ward = await Ward.findById(req.params.id);
    if (!ward) {
      return res.status(404).json({ message: 'Ward not found' });
    }

    // Check if ward has assigned nurses
    const assignedNurses = await Nurse.countDocuments({ 
      currentWard: ward._id, 
      isActive: true 
    });

    if (assignedNurses > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete ward with assigned nurses. Please reassign nurses first.' 
      });
    }

    // Check if ward has future schedules
    const futureSchedules = await Schedule.countDocuments({
      ward: ward._id,
      date: { $gte: new Date() },
      status: { $in: ['scheduled', 'confirmed'] }
    });

    if (futureSchedules > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete ward with future schedules. Please cancel or reassign schedules first.' 
      });
    }

    // Soft delete
    ward.isActive = false;
    await ward.save();

    res.json({
      success: true,
      message: 'Ward deactivated successfully'
    });
  } catch (error) {
    console.error('Delete ward error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/wards/:id/nurses
// @desc    Get nurses assigned to a ward
// @access  Private
router.get('/:id/nurses', protect, async (req, res) => {
  try {
    const ward = await Ward.findById(req.params.id);
    if (!ward) {
      return res.status(404).json({ message: 'Ward not found' });
    }

    const nurses = await Nurse.find({ 
      currentWard: ward._id, 
      isActive: true 
    })
    .populate('user', 'profile email lastLogin')
    .sort({ 'experience.years': -1, performanceRating: -1 });

    res.json({
      success: true,
      data: nurses
    });
  } catch (error) {
    console.error('Get ward nurses error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/wards/:id/schedule
// @desc    Get ward schedule
// @access  Private
router.get('/:id/schedule', protect, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const ward = await Ward.findById(req.params.id);
    if (!ward) {
      return res.status(404).json({ message: 'Ward not found' });
    }

    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter = {
        date: {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        }
      };
    } else {
      // Default to current week
      const now = new Date();
      const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
      const endOfWeek = new Date(now.setDate(now.getDate() - now.getDay() + 6));
      dateFilter = {
        date: {
          $gte: startOfWeek,
          $lte: endOfWeek
        }
      };
    }

    const schedules = await Schedule.find({
      ward: ward._id,
      ...dateFilter
    })
    .populate('nurse', 'user employeeId experience')
    .populate({
      path: 'nurse',
      populate: {
        path: 'user',
        select: 'profile'
      }
    })
    .sort({ date: 1, startTime: 1 });

    res.json({
      success: true,
      data: schedules
    });
  } catch (error) {
    console.error('Get ward schedule error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/wards/departments
// @desc    Get all available departments
// @access  Private
router.get('/meta/departments', protect, (req, res) => {
  const departments = [
    'Emergency',
    'ICU',
    'Cardiology',
    'Pediatrics',
    'Surgery',
    'Maternity',
    'Oncology',
    'Neurology',
    'Orthopedics',
    'General Medicine'
  ];

  res.json({
    success: true,
    data: departments
  });
});

module.exports = router;
