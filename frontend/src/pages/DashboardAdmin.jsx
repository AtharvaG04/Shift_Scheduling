import React from 'react';
import { Grid, Paper, Typography, Box, Chip, Stack } from '@mui/material';
import api from '../lib/api';

export default function DashboardAdmin() {
  const [scheduleStats, setScheduleStats] = React.useState(null);
  const [emergencyStats, setEmergencyStats] = React.useState(null);

  React.useEffect(() => {
    const fetchData = async () => {
      try {
        const [s, e] = await Promise.all([
          api.get('/schedules/dashboard'),
          api.get('/emergency/dashboard'),
        ]);
        setScheduleStats(s.data.data);
        setEmergencyStats(e.data.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, []);

  return (
    <Box>
      <Typography variant="h5" gutterBottom>Admin Dashboard</Typography>
      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6">Schedules</Typography>
            {scheduleStats ? (
              <Stack direction="row" spacing={1} mt={1} flexWrap="wrap">
                <Chip label={`Today: ${scheduleStats.stats.today.total}`} />
                <Chip color="primary" label={`Confirmed: ${scheduleStats.stats.today.confirmed}`} />
                <Chip color="success" label={`Completed: ${scheduleStats.stats.today.completed}`} />
                <Chip color="error" label={`Cancelled: ${scheduleStats.stats.today.cancelled}`} />
              </Stack>
            ) : (
              <Typography variant="body2">Loading...</Typography>
            )}
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6">Emergencies</Typography>
            {emergencyStats ? (
              <Stack direction="row" spacing={1} mt={1} flexWrap="wrap">
                <Chip color="error" label={`Active: ${emergencyStats.stats.active}`} />
                <Chip color="error" variant="outlined" label={`Critical: ${emergencyStats.stats.critical}`} />
                <Chip color="warning" label={`Overdue: ${emergencyStats.stats.overdue}`} />
                <Chip color="primary" label={`Avg Resp (min): ${emergencyStats.stats.avgResponseTime}`} />
              </Stack>
            ) : (
              <Typography variant="body2">Loading...</Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
