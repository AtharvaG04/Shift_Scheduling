const express = require('express');
const { body, validationResult } = require('express-validator');
const Schedule = require('../models/Schedule');
const Nurse = require('../models/Nurse');
const Ward = require('../models/Ward');
const moment = require('moment');
const { protect, adminOrSupervisor } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/schedules
// @desc    Get all schedules
// @access  Private (Admin/Supervisor)
router.get('/', protect, adminOrSupervisor, async (req, res) => {
  try {
    const { 
      ward, 
      nurse, 
      startDate, 
      endDate, 
      shift, 
      status,
      page = 1, 
      limit = 20 
    } = req.query;
    
    let query = {};
    
    if (ward) query.ward = ward;
    if (nurse) query.nurse = nurse;
    if (shift) query.shift = shift;
    if (status) query.status = status;
    
    // Date range filter
    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    } else {
      // Default to current month
      const startOfMonth = moment().startOf('month').toDate();
      const endOfMonth = moment().endOf('month').toDate();
      query.date = { $gte: startOfMonth, $lte: endOfMonth };
    }

    const schedules = await Schedule.find(query)
      .populate('nurse', 'user employeeId experience')
      .populate({
        path: 'nurse',
        populate: {
          path: 'user',
          select: 'profile'
        }
      })
      .populate('ward', 'name department location')
      .populate('createdBy', 'profile')
      .sort({ date: 1, startTime: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Schedule.countDocuments(query);

    res.json({
      success: true,
      data: schedules,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (error) {
    console.error('Get schedules error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/schedules
// @desc    Create new schedule
// @access  Private (Admin/Supervisor)
router.post('/', protect, adminOrSupervisor, [
  body('nurse').isMongoId().withMessage('Valid nurse ID is required'),
  body('ward').isMongoId().withMessage('Valid ward ID is required'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('shift').isIn(['morning', 'afternoon', 'night']).withMessage('Valid shift is required'),
  body('startTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid start time is required'),
  body('endTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid end time is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { nurse, ward, date, shift, startTime, endTime, notes } = req.body;

    // Check if nurse exists and is active
    const nurseDoc = await Nurse.findById(nurse);
    if (!nurseDoc || !nurseDoc.isActive) {
      return res.status(400).json({ message: 'Nurse not found or inactive' });
    }

    // Check if ward exists and is active
    const wardDoc = await Ward.findById(ward);
    if (!wardDoc || !wardDoc.isActive) {
      return res.status(400).json({ message: 'Ward not found or inactive' });
    }

    // Check for conflicting schedules
    const conflictingSchedule = await Schedule.findOne({
      nurse,
      date: new Date(date),
      shift,
      status: { $in: ['scheduled', 'confirmed'] }
    });

    if (conflictingSchedule) {
      return res.status(400).json({ 
        message: 'Nurse already has a schedule for this date and shift' 
      });
    }

    // Check nurse availability for the day
    const dayOfWeek = moment(date).format('dddd').toLowerCase();
    const nurseAvailability = nurseDoc.availability[dayOfWeek];
    
    if (!nurseAvailability || !nurseAvailability.available || 
        !nurseAvailability.shifts.includes(shift)) {
      return res.status(400).json({ 
        message: 'Nurse is not available for this day and shift' 
      });
    }

    // Check if nurse can work more hours this week
    if (!nurseDoc.canWorkMoreHours) {
      return res.status(400).json({ 
        message: 'Nurse has reached maximum hours for this week' 
      });
    }

    const schedule = new Schedule({
      nurse,
      ward,
      date: new Date(date),
      shift,
      startTime,
      endTime,
      notes,
      createdBy: req.user._id
    });

    await schedule.save();

    // Update nurse's current hours (approximate)
    const shiftHours = schedule.shiftDuration;
    nurseDoc.currentHoursThisWeek += shiftHours;
    await nurseDoc.save();

    const populatedSchedule = await Schedule.findById(schedule._id)
      .populate('nurse', 'user employeeId')
      .populate({
        path: 'nurse',
        populate: {
          path: 'user',
          select: 'profile'
        }
      })
      .populate('ward', 'name department')
      .populate('createdBy', 'profile');

    res.status(201).json({
      success: true,
      message: 'Schedule created successfully',
      data: populatedSchedule
    });
  } catch (error) {
    console.error('Create schedule error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/schedules/:id
// @desc    Update schedule
// @access  Private (Admin/Supervisor)
router.put('/:id', protect, adminOrSupervisor, [
  body('status').optional().isIn(['scheduled', 'confirmed', 'completed', 'cancelled', 'no-show']),
  body('hoursWorked').optional().isFloat({ min: 0, max: 24 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const schedule = await Schedule.findById(req.params.id);
    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }

    const { status, notes, hoursWorked } = req.body;

    // Update fields
    if (status) schedule.status = status;
    if (notes !== undefined) schedule.notes = notes;
    if (hoursWorked !== undefined) schedule.hoursWorked = hoursWorked;
    
    schedule.lastModifiedBy = req.user._id;
    await schedule.save();

    const updatedSchedule = await Schedule.findById(schedule._id)
      .populate('nurse', 'user employeeId')
      .populate({
        path: 'nurse',
        populate: {
          path: 'user',
          select: 'profile'
        }
      })
      .populate('ward', 'name department')
      .populate('lastModifiedBy', 'profile');

    res.json({
      success: true,
      message: 'Schedule updated successfully',
      data: updatedSchedule
    });
  } catch (error) {
    console.error('Update schedule error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/schedules/:id
// @desc    Cancel schedule
// @access  Private (Admin/Supervisor)
router.delete('/:id', protect, adminOrSupervisor, async (req, res) => {
  try {
    const schedule = await Schedule.findById(req.params.id);
    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }

    // Check if schedule can be cancelled
    if (schedule.status === 'completed') {
      return res.status(400).json({ message: 'Cannot cancel completed schedule' });
    }

    const prevStatus = schedule.status;
    const shiftHours = schedule.shiftDuration;

    schedule.status = 'cancelled';
    schedule.lastModifiedBy = req.user._id;
    await schedule.save();

    // Update nurse's hours if schedule was previously scheduled/confirmed
    if (prevStatus === 'confirmed' || prevStatus === 'scheduled') {
      const nurse = await Nurse.findById(schedule.nurse);
      if (nurse) {
        nurse.currentHoursThisWeek = Math.max(0, nurse.currentHoursThisWeek - shiftHours);
        await nurse.save();
      }
    }

    res.json({
      success: true,
      message: 'Schedule cancelled successfully'
    });
  } catch (error) {
    console.error('Cancel schedule error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/schedules/dashboard
// @desc    Get dashboard data for schedules
// @access  Private (Admin/Supervisor)
router.get('/dashboard', protect, adminOrSupervisor, async (req, res) => {
  try {
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));
    const startOfWeek = moment().startOf('week').toDate();
    const endOfWeek = moment().endOf('week').toDate();

    // Today's schedules
    const todaySchedules = await Schedule.find({
      date: { $gte: startOfDay, $lte: endOfDay }
    }).populate('nurse ward');

    // This week's schedules
    const weekSchedules = await Schedule.find({
      date: { $gte: startOfWeek, $lte: endOfWeek }
    });

    // Statistics
    const stats = {
      today: {
        total: todaySchedules.length,
        confirmed: todaySchedules.filter(s => s.status === 'confirmed').length,
        completed: todaySchedules.filter(s => s.status === 'completed').length,
        cancelled: todaySchedules.filter(s => s.status === 'cancelled').length
      },
      week: {
        total: weekSchedules.length,
        confirmed: weekSchedules.filter(s => s.status === 'confirmed').length,
        completed: weekSchedules.filter(s => s.status === 'completed').length,
        cancelled: weekSchedules.filter(s => s.status === 'cancelled').length
      }
    };

    // Upcoming schedules (next 7 days)
    const nextWeek = moment().add(7, 'days').toDate();
    const upcomingSchedules = await Schedule.find({
      date: { $gte: new Date(), $lte: nextWeek },
      status: { $in: ['scheduled', 'confirmed'] }
    })
    .populate('nurse', 'user employeeId')
    .populate({
      path: 'nurse',
      populate: {
        path: 'user',
        select: 'profile'
      }
    })
    .populate('ward', 'name department')
    .sort({ date: 1, startTime: 1 })
    .limit(10);

    res.json({
      success: true,
      data: {
        stats,
        todaySchedules: todaySchedules.slice(0, 10),
        upcomingSchedules
      }
    });
  } catch (error) {
    console.error('Get schedule dashboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/schedules/bulk
// @desc    Create multiple schedules
// @access  Private (Admin/Supervisor)
router.post('/bulk', protect, adminOrSupervisor, [
  body('schedules').isArray({ min: 1 }).withMessage('Schedules array is required'),
  body('schedules.*.nurse').isMongoId(),
  body('schedules.*.ward').isMongoId(),
  body('schedules.*.date').isISO8601(),
  body('schedules.*.shift').isIn(['morning', 'afternoon', 'night'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { schedules } = req.body;
    const createdSchedules = [];
    const errors_list = [];

    for (let i = 0; i < schedules.length; i++) {
      const scheduleData = schedules[i];
      
      try {
        // Check for conflicts
        const conflictingSchedule = await Schedule.findOne({
          nurse: scheduleData.nurse,
          date: new Date(scheduleData.date),
          shift: scheduleData.shift,
          status: { $in: ['scheduled', 'confirmed'] }
        });

        if (conflictingSchedule) {
          errors_list.push({
            index: i,
            error: 'Conflicting schedule exists'
          });
          continue;
        }

        const schedule = new Schedule({
          ...scheduleData,
          date: new Date(scheduleData.date),
          createdBy: req.user._id
        });

        await schedule.save();
        createdSchedules.push(schedule);
      } catch (error) {
        errors_list.push({
          index: i,
          error: error.message
        });
      }
    }

    res.status(201).json({
      success: true,
      message: `Created ${createdSchedules.length} schedules`,
      data: {
        created: createdSchedules.length,
        errors: errors_list.length,
        errorDetails: errors_list
      }
    });
  } catch (error) {
    console.error('Bulk create schedules error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
