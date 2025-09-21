# Nurse Scheduling Application

A comprehensive MERN stack application for managing nurse schedules, shifts, and emergency assignments in hospitals.

## Features

- 🏥 **Ward Management**: Organize nurses by different hospital wards
- ⏰ **Shift Scheduling**: Manage nurse working hours and shifts
- 🚨 **Emergency Assignment**: Automatically assign the most experienced nurse for emergencies
- 👩‍⚕️ **Nurse Dashboard**: Individual dashboards for all nurses
- 🔐 **Authentication**: Secure login/logout functionality
- 📊 **Admin Dashboard**: Comprehensive management interface for administrators

## Tech Stack

### Backend
- Node.js
- Express.js
- MongoDB with Mongoose
- JWT Authentication
- bcryptjs for password hashing

### Frontend
- React.js
- ShadCN UI Components
- TailwindCSS
- Material UI
- Framer Motion for animations
- Axios for API calls

## Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm run install-deps
   ```

3. Set up environment variables:
   - Create `.env` file in the backend directory
   - Add your MongoDB connection string and JWT secret

4. Start the development server:
   ```bash
   npm run dev
   ```

## Project Structure

```
nurse-scheduling-app/
├── backend/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── controllers/
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   └── utils/
│   └── public/
└── package.json
```

## Usage

1. Admin can create wards and manage nurses
2. Nurses can view their schedules and update availability
3. Emergency assignments are automatically handled based on experience and availability
4. Real-time updates for schedule changes

## Contributing

Please read the contributing guidelines before making any changes.

## License

MIT License
