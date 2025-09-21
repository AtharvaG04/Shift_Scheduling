import React from 'react';
import { Typography, Paper, Box, List, ListItem, ListItemText, Chip, Stack } from '@mui/material';
import api from '../lib/api';

const priorityColor = (p) => ({
  critical: 'error',
  high: 'warning',
  medium: 'info',
  low: 'default',
}[p] || 'default');

export default function Emergencies() {
  const [emergencies, setEmergencies] = React.useState([]);

  React.useEffect(() => {
    const fetchData = async () => {
      try {
        const { data } = await api.get('/emergency');
        setEmergencies(data.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, []);

  return (
    <Box>
      <Typography variant="h5" gutterBottom>Emergencies</Typography>
      <Paper sx={{ p: 2 }}>
        <List>
          {emergencies.map((e) => (
            <ListItem key={e._id} divider alignItems="flex-start">
              <ListItemText
                primary={
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography variant="subtitle1">{e.title}</Typography>
                    <Chip size="small" color={priorityColor(e.priority)} label={e.priority.toUpperCase()} />
                    <Chip size="small" label={e.status} />
                  </Stack>
                }
                secondary={`Ward: ${e.ward?.name || ''} | Assigned: ${e.assignedNurse ? (e.assignedNurse.user?.profile?.firstName + ' ' + e.assignedNurse.user?.profile?.lastName) : 'Unassigned'}`}
              />
            </ListItem>
          ))}
          {emergencies.length === 0 && (
            <Typography variant="body2">No emergencies found.</Typography>
          )}
        </List>
      </Paper>
    </Box>
  );
}
