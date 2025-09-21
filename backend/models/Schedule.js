const mongoose = require('mongoose');

const scheduleSchema = new mongoose.Schema({
  nurse: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Nurse',
    required: true
  },
  ward: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ward',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  shift: {
    type: String,
    enum: ['morning', 'afternoon', 'night'],
    required: true
  },
  startTime: {
    type: String,
    required: true
  },
  endTime: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['scheduled', 'confirmed', 'completed', 'cancelled', 'no-show'],
    default: 'scheduled'
  },
  isEmergencyAssignment: {
    type: Boolean,
    default: false
  },
  emergencyDetails: {
    assignedAt: Date,
    reason: String,
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical']
    }
  },
  notes: {
    type: String,
    trim: true
  },
  hoursWorked: {
    type: Number,
    min: 0,
    max: 24
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  lastModifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Calculate shift duration in hours
scheduleSchema.virtual('shiftDuration').get(function() {
  if (!this.startTime || !this.endTime) return 0;
  
  const start = new Date(`2000-01-01 ${this.startTime}`);
  const end = new Date(`2000-01-01 ${this.endTime}`);
  
  // Handle overnight shifts
  if (end < start) {
    end.setDate(end.getDate() + 1);
  }
  
  return (end - start) / (1000 * 60 * 60); // Convert to hours
});

// Check if schedule is for today
scheduleSchema.virtual('isToday').get(function() {
  const today = new Date();
  const scheduleDate = new Date(this.date);
  return today.toDateString() === scheduleDate.toDateString();
});

// Check if schedule is upcoming
scheduleSchema.virtual('isUpcoming').get(function() {
  const today = new Date();
  const scheduleDate = new Date(this.date);
  return scheduleDate > today;
});

// Get day of week
scheduleSchema.virtual('dayOfWeek').get(function() {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[new Date(this.date).getDay()];
});

// Compound index for efficient queries
scheduleSchema.index({ nurse: 1, date: 1, shift: 1 }, { unique: true });
scheduleSchema.index({ ward: 1, date: 1, shift: 1 });
scheduleSchema.index({ date: 1, status: 1 });

scheduleSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Schedule', scheduleSchema);
