const mongoose = require('mongoose');

const wardSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  department: {
    type: String,
    required: true,
    enum: [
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
    ]
  },
  capacity: {
    type: Number,
    required: true,
    min: 1
  },
  currentOccupancy: {
    type: Number,
    default: 0,
    min: 0
  },
  requiredNurses: {
    morning: {
      type: Number,
      required: true,
      min: 1
    },
    afternoon: {
      type: Number,
      required: true,
      min: 1
    },
    night: {
      type: Number,
      required: true,
      min: 1
    }
  },
  specialRequirements: [{
    type: String,
    trim: true
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  location: {
    floor: {
      type: Number,
      required: true
    },
    wing: {
      type: String,
      required: true,
      trim: true
    }
  }
}, {
  timestamps: true
});

// Calculate occupancy rate
wardSchema.virtual('occupancyRate').get(function() {
  return this.capacity > 0 ? (this.currentOccupancy / this.capacity) * 100 : 0;
});

// Check if ward is at capacity
wardSchema.virtual('isAtCapacity').get(function() {
  return this.currentOccupancy >= this.capacity;
});

// Get total required nurses per day
wardSchema.virtual('totalRequiredNurses').get(function() {
  return this.requiredNurses.morning + this.requiredNurses.afternoon + this.requiredNurses.night;
});

wardSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Ward', wardSchema);
