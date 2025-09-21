import React from 'react';
import { Typography, Paper, Box, Grid, Chip, Stack, Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem, Alert } from '@mui/material';
import api from '../lib/api';
import { useAuth } from '../store/auth';

export default function Wards() {
  const [wards, setWards] = React.useState([]);
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'supervisor';

  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [form, setForm] = React.useState({
    name: '',
    description: '',
    department: 'Emergency',
    capacity: 10,
    requiredNurses: { morning: 2, afternoon: 2, night: 2 },
    location: { floor: 1, wing: 'A' }
  });

  React.useEffect(() => {
    const fetchData = async () => {
      try {
        const { data } = await api.get('/wards');
        setWards(data.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, []);

  const handleCreate = async () => {
    setError('');
    setSaving(true);
    try {
      await api.post('/wards', form);
      const { data } = await api.get('/wards');
      setWards(data.data || []);
      setOpen(false);
      setForm({
        name: '', description: '', department: 'Emergency', capacity: 10,
        requiredNurses: { morning: 2, afternoon: 2, night: 2 },
        location: { floor: 1, wing: 'A' }
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create ward');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      <Typography variant="h5" gutterBottom>Wards</Typography>
      {isAdmin && (
        <Button sx={{ mb: 2 }} variant="contained" onClick={() => setOpen(true)}>Add Ward</Button>
      )}
      <Grid container spacing={2}>
        {wards.map((w) => (
          <Grid item xs={12} md={6} lg={4} key={w._id}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6">{w.name}</Typography>
              <Typography variant="body2" color="text.secondary">{w.department}</Typography>
              <Stack direction="row" spacing={1} mt={1}>
                <Chip label={`Capacity: ${w.capacity}`} />
                <Chip label={`Occupancy: ${w.currentOccupancy}`} />
                <Chip color="primary" label={`Nurses: ${w.nurseCount || 0}`} />
              </Stack>
              <Button sx={{ mt: 2 }} variant="outlined" size="small">View Details</Button>
            </Paper>
          </Grid>
        ))}
      </Grid>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Create Ward</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField label="Name" value={form.name} onChange={(e)=>setForm({...form, name:e.target.value})} required fullWidth />
            <TextField label="Description" value={form.description} onChange={(e)=>setForm({...form, description:e.target.value})} fullWidth />
            <TextField label="Department" select value={form.department} onChange={(e)=>setForm({...form, department:e.target.value})} fullWidth>
              {['Emergency','ICU','Cardiology','Pediatrics','Surgery','Maternity','Oncology','Neurology','Orthopedics','General Medicine'].map(dep => (
                <MenuItem key={dep} value={dep}>{dep}</MenuItem>
              ))}
            </TextField>
            <TextField label="Capacity" type="number" value={form.capacity} onChange={(e)=>setForm({...form, capacity: parseInt(e.target.value||'0',10)})} fullWidth />
            <Stack direction="row" spacing={2}>
              <TextField label="Morning Nurses" type="number" value={form.requiredNurses.morning} onChange={(e)=>setForm({...form, requiredNurses: {...form.requiredNurses, morning: parseInt(e.target.value||'0',10)}})} fullWidth />
              <TextField label="Afternoon Nurses" type="number" value={form.requiredNurses.afternoon} onChange={(e)=>setForm({...form, requiredNurses: {...form.requiredNurses, afternoon: parseInt(e.target.value||'0',10)}})} fullWidth />
              <TextField label="Night Nurses" type="number" value={form.requiredNurses.night} onChange={(e)=>setForm({...form, requiredNurses: {...form.requiredNurses, night: parseInt(e.target.value||'0',10)}})} fullWidth />
            </Stack>
            <Stack direction="row" spacing={2}>
              <TextField label="Floor" type="number" value={form.location.floor} onChange={(e)=>setForm({...form, location: {...form.location, floor: parseInt(e.target.value||'1',10)}})} fullWidth />
              <TextField label="Wing" value={form.location.wing} onChange={(e)=>setForm({...form, location: {...form.location, wing: e.target.value}})} fullWidth />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={()=>setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={saving}>{saving? 'Saving...' : 'Create'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
