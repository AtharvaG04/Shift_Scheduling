const mongoose = require('mongoose');

const emergencySchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  ward: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ward',
    required: true
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    required: true
  },
  requiredSpecializations: [{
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
  assignedNurse: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Nurse'
  },
  status: {
    type: String,
    enum: ['open', 'assigned', 'in-progress', 'resolved', 'cancelled'],
    default: 'open'
  },
  estimatedDuration: {
    type: Number, // in hours
    required: true,
    min: 0.5,
    max: 24
  },
  actualDuration: {
    type: Number, // in hours
    min: 0
  },
  reportedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  assignedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  assignedAt: {
    type: Date
  },
  resolvedAt: {
    type: Date
  },
  notes: [{
    content: {
      type: String,
      required: true,
      trim: true
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    addedAt: {
      type: Date,
      default: Date.now
    }
  }],
  patientInfo: {
    age: Number,
    gender: {
      type: String,
      enum: ['male', 'female', 'other']
    },
    condition: String,
    allergies: [String],
    medications: [String]
  }
}, {
  timestamps: true
});

// Calculate response time (time from creation to assignment)
emergencySchema.virtual('responseTime').get(function() {
  if (!this.assignedAt) return null;
  return (this.assignedAt - this.createdAt) / (1000 * 60); // in minutes
});

// Calculate resolution time (time from creation to resolution)
emergencySchema.virtual('resolutionTime').get(function() {
  if (!this.resolvedAt) return null;
  return (this.resolvedAt - this.createdAt) / (1000 * 60 * 60); // in hours
});

// Check if emergency is overdue (based on priority)
emergencySchema.virtual('isOverdue').get(function() {
  if (this.status === 'resolved' || this.status === 'cancelled') return false;
  
  const now = new Date();
  const timeSinceCreated = (now - this.createdAt) / (1000 * 60); // in minutes
  
  // Define response time limits based on priority
  const responseTimeLimits = {
    'critical': 5,   // 5 minutes
    'high': 15,      // 15 minutes
    'medium': 30,    // 30 minutes
    'low': 60        // 60 minutes
  };
  
  return timeSinceCreated > responseTimeLimits[this.priority];
});

// Get priority color for UI
emergencySchema.virtual('priorityColor').get(function() {
  const colors = {
    'critical': '#dc2626', // red-600
    'high': '#ea580c',     // orange-600
    'medium': '#d97706',   // amber-600
    'low': '#65a30d'       // lime-600
  };
  return colors[this.priority];
});

// Index for efficient queries
emergencySchema.index({ ward: 1, status: 1 });
emergencySchema.index({ priority: 1, createdAt: -1 });
emergencySchema.index({ assignedNurse: 1, status: 1 });

emergencySchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Emergency', emergencySchema);
