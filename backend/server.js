const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const User = require('./models/User');
const Ward = require('./models/Ward');
const Nurse = require('./models/Nurse');
const Schedule = require('./models/Schedule');
const Emergency = require('./models/Emergency');

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/nurses', require('./routes/nurses'));
app.use('/api/wards', require('./routes/wards'));
app.use('/api/schedules', require('./routes/schedules'));
app.use('/api/emergency', require('./routes/emergency'));

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/nurse_scheduling', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(async () => {
  console.log('MongoDB connected successfully');
  // Seed default admin and sample data if needed
  try {
    const adminExists = await User.exists({ role: 'admin' });
    if (!adminExists) {
      const admin = new User({
        email: 'admin@hospital.test',
        password: 'Admin@12345',
        role: 'admin',
        profile: { firstName: 'Admin', lastName: 'User', phone: '' }
      });
      await admin.save();
      console.log('Seeded default admin: admin@hospital.test / Admin@12345');
    }

    const wardCount = await Ward.countDocuments();
    if (wardCount === 0) {
      await Ward.create([
        {
          name: 'Emergency Ward',
          description: 'Handles urgent and critical cases',
          department: 'Emergency',
          capacity: 20,
          requiredNurses: { morning: 5, afternoon: 5, night: 4 },
          specialRequirements: ['Emergency Care', 'Critical Care'],
          location: { floor: 1, wing: 'A' }
        },
        {
          name: 'ICU Ward',
          description: 'Intensive Care Unit',
          department: 'ICU',
          capacity: 12,
          requiredNurses: { morning: 4, afternoon: 4, night: 3 },
          specialRequirements: ['Critical Care'],
          location: { floor: 2, wing: 'B' }
        }
      ]);
      console.log('Seeded sample wards');
    }

    // Seed sample nurses if none
    const nurseCount = await Nurse.countDocuments();
    if (nurseCount === 0) {
      // Create two nurse users first
      const nurseUsers = await User.insertMany([
        {
          email: 'nurse1@hospital.test',
          password: 'Nurse@12345',
          role: 'nurse',
          profile: { firstName: 'Jane', lastName: 'Doe', phone: '111-111-1111' }
        },
        {
          email: 'nurse2@hospital.test',
          password: 'Nurse@12345',
          role: 'nurse',
          profile: { firstName: 'John', lastName: 'Smith', phone: '222-222-2222' }
        }
      ]);

      const emergencyWard = await Ward.findOne({ name: 'Emergency Ward' });
      const icuWard = await Ward.findOne({ name: 'ICU Ward' });

      await Nurse.create([
        {
          user: nurseUsers[0]._id,
          employeeId: 'NUR-0001',
          licenseNumber: 'LIC-111111',
          specializations: ['Emergency Care', 'Critical Care'],
          experience: { years: 6, level: 'Senior' },
          currentWard: emergencyWard?._id,
          preferredShifts: ['morning', 'afternoon'],
          availability: {
            monday: { available: true, shifts: ['morning', 'afternoon'] },
            tuesday: { available: true, shifts: ['morning'] },
            wednesday: { available: true, shifts: ['afternoon'] },
            thursday: { available: true, shifts: ['morning', 'afternoon'] },
            friday: { available: true, shifts: ['morning'] },
            saturday: { available: true, shifts: ['morning'] },
            sunday: { available: false, shifts: [] },
          },
          performanceRating: 4.5,
          maxHoursPerWeek: 48,
        },
        {
          user: nurseUsers[1]._id,
          employeeId: 'NUR-0002',
          licenseNumber: 'LIC-222222',
          specializations: ['Critical Care', 'General Nursing'],
          experience: { years: 3, level: 'Mid-level' },
          currentWard: icuWard?._id,
          preferredShifts: ['night'],
          availability: {
            monday: { available: true, shifts: ['night'] },
            tuesday: { available: true, shifts: ['night'] },
            wednesday: { available: true, shifts: ['night'] },
            thursday: { available: true, shifts: ['night'] },
            friday: { available: true, shifts: ['night'] },
            saturday: { available: false, shifts: [] },
            sunday: { available: false, shifts: [] },
          },
          performanceRating: 4.0,
          maxHoursPerWeek: 40,
        }
      ]);
      console.log('Seeded sample nurses (nurse1@hospital.test / Nurse@12345, nurse2@hospital.test / Nurse@12345)');
    }

    // Seed some schedules for current week if none
    const scheduleCount = await Schedule.countDocuments();
    if (scheduleCount === 0) {
      const [n1, n2] = await Nurse.find().limit(2);
      const emergencyWard = await Ward.findOne({ name: 'Emergency Ward' });
      const icuWard = await Ward.findOne({ name: 'ICU Ward' });

      const today = new Date();
      const dates = [0, 1, 2].map(d => new Date(today.getFullYear(), today.getMonth(), today.getDate() + d));

      await Schedule.create([
        {
          nurse: n1?._id,
          ward: emergencyWard?._id,
          date: dates[0],
          shift: 'morning',
          startTime: '08:00',
          endTime: '14:00',
          status: 'confirmed',
          createdBy: (await User.findOne({ role: 'admin' }))._id
        },
        {
          nurse: n2?._id,
          ward: icuWard?._id,
          date: dates[1],
          shift: 'night',
          startTime: '22:00',
          endTime: '06:00',
          status: 'scheduled',
          createdBy: (await User.findOne({ role: 'admin' }))._id
        }
      ]);
      console.log('Seeded sample schedules');
    }

    // Seed one emergency if none
    const emergencyCount = await Emergency.countDocuments();
    if (emergencyCount === 0) {
      const emergencyWard = await Ward.findOne({ name: 'Emergency Ward' });
      const reporter = await User.findOne({ role: 'admin' });

      await Emergency.create({
        title: 'Chest Pain Assessment',
        description: 'Patient arrived with acute chest pain, immediate assessment required.',
        ward: emergencyWard._id,
        priority: 'high',
        requiredSpecializations: ['Emergency Care'],
        estimatedDuration: 2,
        reportedBy: reporter._id,
        status: 'open'
      });
      console.log('Seeded sample emergency');
    }
  } catch (seedErr) {
    console.error('Seeding error:', seedErr);
  }
})
.catch(err => console.error('MongoDB connection error:', err));

// Basic route
app.get('/', (req, res) => {
  res.json({ message: 'Nurse Scheduling API is running!' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
