require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const leadsRoutes = require('./routes/leads');
const tagsRoutes = require('./routes/tags');
const segmentsRoutes = require('./routes/segments');
const templatesRoutes = require('./routes/templates');
const campaignsRoutes = require('./routes/campaigns');
const settingsRoutes = require('./routes/settings');
const syncRoutes = require('./routes/sync');
const trackingRoutes = require('./routes/tracking');
const analyticsRoutes = require('./routes/analytics');
const { errorHandler } = require('./middleware/errorHandler');
const { requireAuth } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());

// Public routes (no auth required)
app.use('/api/track', trackingRoutes);
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/leads', requireAuth, leadsRoutes);
app.use('/api/tags', requireAuth, tagsRoutes);
app.use('/api/segments', requireAuth, segmentsRoutes);
app.use('/api/templates', requireAuth, templatesRoutes);
app.use('/api/campaigns', requireAuth, campaignsRoutes);
app.use('/api/settings', requireAuth, settingsRoutes);
app.use('/api/sync', requireAuth, syncRoutes);
app.use('/api/analytics', requireAuth, analyticsRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Serve React app in production
if (process.env.NODE_ENV === 'production') {
  const publicDir = path.join(__dirname, '../public');
  app.use(express.static(publicDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
});
