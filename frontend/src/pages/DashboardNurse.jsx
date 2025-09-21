import React from 'react';
import { Typography, Paper, Box, List, ListItem, ListItemText } from '@mui/material';
import { useAuth } from '../store/auth';
import api from '../lib/api';

export default function DashboardNurse() {
  const { user } = useAuth();
  const [schedules, setSchedules] = React.useState([]);

  React.useEffect(() => {
    const fetchData = async () => {
      try {
        const { data } = await api.get('/nurses/me/schedule');
        setSchedules(data.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, []);

  return (
    <Box>
      <Typography variant="h5" gutterBottom>Welcome, {user?.profile?.firstName}</Typography>
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>My Schedule (This Week)</Typography>
        <List>
          {schedules.map((s) => (
            <ListItem key={s._id} divider>
              <ListItemText
                primary={`${new Date(s.date).toDateString()} - ${s.shift.toUpperCase()} (${s.startTime}-${s.endTime})`}
                secondary={`Ward: ${s.ward?.name || ''} | Status: ${s.status}${s.isEmergencyAssignment ? ' | Emergency' : ''}`}
              />
            </ListItem>
          ))}
          {schedules.length === 0 && (
            <Typography variant="body2">No schedules found.</Typography>
          )}
        </List>
      </Paper>
    </Box>
  );
}
