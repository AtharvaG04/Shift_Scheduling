import React from 'react';
import { Typography, Paper, Box, List, ListItem, ListItemText } from '@mui/material';
import api from '../lib/api';

export default function Schedules() {
  const [schedules, setSchedules] = React.useState([]);

  React.useEffect(() => {
    const fetchData = async () => {
      try {
        const { data } = await api.get('/schedules');
        setSchedules(data.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, []);

  return (
    <Box>
      <Typography variant="h5" gutterBottom>Schedules</Typography>
      <Paper sx={{ p: 2 }}>
        <List>
          {schedules.map((s) => (
            <ListItem key={s._id} divider>
              <ListItemText
                primary={`${new Date(s.date).toDateString()} - ${s.shift.toUpperCase()} (${s.startTime}-${s.endTime})`}
                secondary={`Ward: ${s.ward?.name || ''} | Nurse: ${s.nurse?.user?.profile?.firstName || ''} ${s.nurse?.user?.profile?.lastName || ''} | Status: ${s.status}`}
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
