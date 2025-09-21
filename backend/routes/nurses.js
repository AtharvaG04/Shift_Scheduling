const express = require('express');
const { body, validationResult } = require('express-validator');
const Nurse = require('../models/Nurse');
const User = require('../models/User');
const Schedule = require('../models/Schedule');
const { protect, adminOrSupervisor } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/nurses
// @desc    Get all nurses
// @access  Private (Admin/Supervisor)
router.get('/', protect, adminOrSupervisor, async (req, res) => {
  try {
    const { ward, specialization, available, page = 1, limit = 10 } = req.query;
    
    let query = {};
    
    // Filter by ward
    if (ward) {
      query.currentWard = ward;
    }
    
    // Filter by specialization
    if (specialization) {
      query.specializations = { $in: [specialization] };
    }
    
    // Filter by availability for emergency
    if (available === 'true') {
      query.isAvailableForEmergency = true;
      query.isActive = true;
    }

    const nurses = await Nurse.find(query)
      .populate('user', 'profile email lastLogin')
      .populate('currentWard', 'name department')
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Nurse.countDocuments(query);

    // Sort in JS using virtuals (experienceScore) and performanceRating
    const sorted = nurses
      .map(n => ({
        doc: n,
        expScore: n.experienceScore || 0,
        perf: n.performanceRating || 0
      }))
      .sort((a, b) => {
        if (b.expScore !== a.expScore) return b.expScore - a.expScore;
        return b.perf - a.perf;
      })
      .map(x => x.doc);

    res.json({
      success: true,
      data: sorted,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (error) {
    console.error('Get nurses error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/nurses/me
// @desc    Get current nurse profile
// @access  Private (Nurse)
router.get('/me', protect, async (req, res) => {
  try {
    const nurse = await Nurse.findOne({ user: req.user._id })
      .populate('user', 'profile email')
      .populate('currentWard', 'name department location');

    if (!nurse) {
      return res.status(404).json({ message: 'Nurse profile not found' });
    }

    res.json({
      success: true,
      data: nurse
    });
  } catch (error) {
    console.error('Get nurse profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/nurses/:id
// @desc    Get nurse by ID
// @access  Private (Admin/Supervisor)
router.get('/:id', protect, adminOrSupervisor, async (req, res) => {
  try {
    const nurse = await Nurse.findById(req.params.id)
      .populate('user', 'profile email lastLogin')
      .populate('currentWard', 'name department location');

    if (!nurse) {
      return res.status(404).json({ message: 'Nurse not found' });
    }

    res.json({
      success: true,
      data: nurse
    });
  } catch (error) {
    console.error('Get nurse error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/nurses/me
// @desc    Update current nurse profile
// @access  Private (Nurse)
router.put('/me', protect, [
  body('specializations').optional().isArray(),
  body('preferredShifts').optional().isArray(),
  body('maxHoursPerWeek').optional().isInt({ min: 20, max: 60 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const nurse = await Nurse.findOne({ user: req.user._id });
    if (!nurse) {
      return res.status(404).json({ message: 'Nurse profile not found' });
    }

    const {
      specializations,
      preferredShifts,
      availability,
      maxHoursPerWeek,
      isAvailableForEmergency
    } = req.body;

    // Update fields
    if (specializations) nurse.specializations = specializations;
    if (preferredShifts) nurse.preferredShifts = preferredShifts;
    if (availability) nurse.availability = { ...nurse.availability, ...availability };
    if (maxHoursPerWeek) nurse.maxHoursPerWeek = maxHoursPerWeek;
    if (isAvailableForEmergency !== undefined) nurse.isAvailableForEmergency = isAvailableForEmergency;

    await nurse.save();

    const updatedNurse = await Nurse.findById(nurse._id)
      .populate('user', 'profile email')
      .populate('currentWard', 'name department location');

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: updatedNurse
    });
  } catch (error) {
    console.error('Update nurse profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/nurses/:id
// @desc    Update nurse profile (Admin/Supervisor)
// @access  Private (Admin/Supervisor)
router.put('/:id', protect, adminOrSupervisor, [
  body('currentWard').optional().isMongoId(),
  body('performanceRating').optional().isFloat({ min: 1, max: 5 }),
  body('isActive').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const nurse = await Nurse.findById(req.params.id);
    if (!nurse) {
      return res.status(404).json({ message: 'Nurse not found' });
    }

    const {
      currentWard,
      performanceRating,
      isActive,
      specializations,
      experience
    } = req.body;

    // Update fields
    if (currentWard !== undefined) nurse.currentWard = currentWard;
    if (performanceRating !== undefined) nurse.performanceRating = performanceRating;
    if (isActive !== undefined) nurse.isActive = isActive;
    if (specializations) nurse.specializations = specializations;
    if (experience) nurse.experience = { ...nurse.experience, ...experience };

    await nurse.save();

    const updatedNurse = await Nurse.findById(nurse._id)
      .populate('user', 'profile email')
      .populate('currentWard', 'name department location');

    res.json({
      success: true,
      message: 'Nurse profile updated successfully',
      data: updatedNurse
    });
  } catch (error) {
    console.error('Update nurse error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/nurses/me/schedule
// @desc    Get current nurse's schedule
// @access  Private (Nurse)
router.get('/me/schedule', protect, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const nurse = await Nurse.findOne({ user: req.user._id });
    if (!nurse) {
      return res.status(404).json({ message: 'Nurse profile not found' });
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
      nurse: nurse._id,
      ...dateFilter
    })
    .populate('ward', 'name department location')
    .sort({ date: 1, startTime: 1 });

    res.json({
      success: true,
      data: schedules
    });
  } catch (error) {
    console.error('Get nurse schedule error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/nurses/me/availability
// @desc    Update nurse availability
// @access  Private (Nurse)
router.post('/me/availability', protect, [
  body('availability').isObject()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const nurse = await Nurse.findOne({ user: req.user._id });
    if (!nurse) {
      return res.status(404).json({ message: 'Nurse profile not found' });
    }

    const { availability } = req.body;
    nurse.availability = { ...nurse.availability, ...availability };
    await nurse.save();

    res.json({
      success: true,
      message: 'Availability updated successfully',
      data: nurse.availability
    });
  } catch (error) {
    console.error('Update availability error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/nurses/available-for-emergency
// @desc    Get nurses available for emergency assignment
// @access  Private (Admin/Supervisor)
router.get('/available-for-emergency/:wardId', protect, adminOrSupervisor, async (req, res) => {
  try {
    const { wardId } = req.params;
    const { specialization, shift } = req.query;

    let query = {
      isAvailableForEmergency: true,
      isActive: true
    };

    // Filter by ward or specialization
    if (wardId !== 'any') {
      query.currentWard = wardId;
    }

    if (specialization) {
      query.specializations = { $in: [specialization] };
    }

    const nurses = await Nurse.find(query)
      .populate('user', 'profile email')
      .populate('currentWard', 'name department');

    // Filter by current availability if shift is specified
    let availableNurses = nurses;
    if (shift) {
      const today = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
      availableNurses = nurses.filter(nurse => {
        const dayAvailability = nurse.availability[today];
        return dayAvailability && dayAvailability.available &&
          (dayAvailability.shifts || []).includes(shift);
      });
    }

    // Filter out nurses who reached max hours (check via virtual in JS)
    availableNurses = availableNurses.filter(n => n.canWorkMoreHours);

    // Sort in JS using virtual experienceScore and performanceRating
    availableNurses.sort((a, b) => {
      const aScore = a.experienceScore || 0;
      const bScore = b.experienceScore || 0;
      if (bScore !== aScore) return bScore - aScore;
      return (b.performanceRating || 0) - (a.performanceRating || 0);
    });

    res.json({
      success: true,
      data: availableNurses
    });
  } catch (error) {
    console.error('Get available nurses error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
