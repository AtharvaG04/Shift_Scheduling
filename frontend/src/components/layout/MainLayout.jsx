import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AppBar, Toolbar, Typography, IconButton, Box, Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Divider, Avatar, Tooltip, Button } from '@mui/material';
import { Dashboard, LocalHospital, CalendarMonth, Report, Logout } from '@mui/icons-material';
import { useAuth } from '../../store/auth';

const navItems = [
  { to: '/dashboard', label: 'Admin Dashboard', icon: <Dashboard /> },
  { to: '/nurse', label: 'Nurse Dashboard', icon: <Dashboard /> },
  { to: '/wards', label: 'Wards', icon: <LocalHospital /> },
  { to: '/schedules', label: 'Schedules', icon: <CalendarMonth /> },
  { to: '/emergencies', label: 'Emergencies', icon: <Report /> },
];

export default function MainLayout() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [open, setOpen] = React.useState(true);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <Box sx={{ display: 'flex', height: '100vh' }}>
      <AppBar position="fixed" color="primary" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar>
          <Typography variant="h6" sx={{ flexGrow: 1 }}>Nurse Scheduling</Typography>
          <Tooltip title={user?.profile?.firstName + ' ' + user?.profile?.lastName}>
            <Avatar sx={{ bgcolor: 'secondary.main', mr: 2 }}>
              {user?.profile?.firstName?.[0] || 'N'}
            </Avatar>
          </Tooltip>
          <Button color="inherit" startIcon={<Logout />} onClick={handleLogout}>Logout</Button>
        </Toolbar>
      </AppBar>

      <Drawer variant="permanent" open={open} sx={{ width: 240, [`& .MuiDrawer-paper`]: { width: 240, boxSizing: 'border-box' } }}>
        <Toolbar />
        <Divider />
        <List>
          {navItems.map((item) => (
            <ListItem key={item.to} disablePadding>
              <ListItemButton component={NavLink} to={item.to}>
                <ListItemIcon>{item.icon}</ListItemIcon>
                <ListItemText primary={item.label} />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, p: 3, backgroundColor: 'background.default' }}>
        <Toolbar />
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
          <Outlet />
        </motion.div>
      </Box>
    </Box>
  );
}
