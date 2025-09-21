const mongoose = require('mongoose');

const nurseSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  employeeId: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  licenseNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  specializations: [{
    type: String,
    enum: [
      'Emergency Care',
      'Critical Care',
      'Pediatric Care',
      'Surgical Care',
      'Cardiac Care',
      'Oncology Care',
      'Maternity Care',
      'Mental Health',
      'Geriatric Care',
      'General Nursing'
    ]
  }],
  experience: {
    years: {
      type: Number,
      required: true,
      min: 0
    },
    level: {
      type: String,
      enum: ['Junior', 'Mid-level', 'Senior', 'Expert'],
      required: true
    }
  },
  currentWard: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ward'
  },
  preferredShifts: [{
    type: String,
    enum: ['morning', 'afternoon', 'night']
  }],
  availability: {
    monday: {
      available: { type: Boolean, default: true },
      shifts: [{ type: String, enum: ['morning', 'afternoon', 'night'] }]
    },
    tuesday: {
      available: { type: Boolean, default: true },
      shifts: [{ type: String, enum: ['morning', 'afternoon', 'night'] }]
    },
    wednesday: {
      available: { type: Boolean, default: true },
      shifts: [{ type: String, enum: ['morning', 'afternoon', 'night'] }]
    },
    thursday: {
      available: { type: Boolean, default: true },
      shifts: [{ type: String, enum: ['morning', 'afternoon', 'night'] }]
    },
    friday: {
      available: { type: Boolean, default: true },
      shifts: [{ type: String, enum: ['morning', 'afternoon', 'night'] }]
    },
    saturday: {
      available: { type: Boolean, default: true },
      shifts: [{ type: String, enum: ['morning', 'afternoon', 'night'] }]
    },
    sunday: {
      available: { type: Boolean, default: true },
      shifts: [{ type: String, enum: ['morning', 'afternoon', 'night'] }]
    }
  },
  certifications: [{
    name: {
      type: String,
      required: true
    },
    issuedBy: {
      type: String,
      required: true
    },
    issuedDate: {
      type: Date,
      required: true
    },
    expiryDate: {
      type: Date,
      required: true
    },
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  performanceRating: {
    type: Number,
    min: 1,
    max: 5,
    default: 3
  },
  isAvailableForEmergency: {
    type: Boolean,
    default: true
  },
  maxHoursPerWeek: {
    type: Number,
    default: 40,
    min: 20,
    max: 60
  },
  currentHoursThisWeek: {
    type: Number,
    default: 0,
    min: 0
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Calculate experience score for emergency assignment
nurseSchema.virtual('experienceScore').get(function() {
  let score = this.experience.years * 10;
  
  // Add points based on level
  switch (this.experience.level) {
    case 'Expert': score += 50; break;
    case 'Senior': score += 30; break;
    case 'Mid-level': score += 15; break;
    case 'Junior': score += 5; break;
  }
  
  // Add points for performance rating
  score += this.performanceRating * 5;
  
  // Add points for specializations
  score += this.specializations.length * 3;
  
  return score;
});

// Check if nurse can work more hours this week
nurseSchema.virtual('canWorkMoreHours').get(function() {
  return this.currentHoursThisWeek < this.maxHoursPerWeek;
});

// Get available days
nurseSchema.virtual('availableDays').get(function() {
  const days = [];
  Object.keys(this.availability).forEach(day => {
    if (this.availability[day].available) {
      days.push(day);
    }
  });
  return days;
});

nurseSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Nurse', nurseSchema);
