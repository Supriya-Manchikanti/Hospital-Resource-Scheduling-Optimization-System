import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/hospital_db';
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';

// --- Middleware ---
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url} (Accept: ${req.headers.accept})`);
  next();
});

app.use(cors());
app.use(express.json());

// --- Auth Helpers ---
const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Unauthorized' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Invalid token' });
  }
};

const isAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Forbidden' });
  next();
};

// --- Mongoose Schemas ---
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'doctor', 'staff'], default: 'staff' },
});

const resourceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  type: { type: String, required: true },
  isCritical: { type: Boolean, default: false },
  status: { type: String, enum: ['available', 'maintenance', 'blocked'], default: 'available' },
  description: String,
  totalQuantity: { type: Number, default: 1 },
  maintenanceUnits: { type: [Number], default: [] },
});

const bookingSchema = new mongoose.Schema({
  resource: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startDate: { type: String, required: true },
  startTime: { type: String, required: true },
  endDate: { type: String, required: true },
  endTime: { type: String, required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'completed'], default: 'pending' },
  purpose: String,
  patientId: String,
  priority: { type: String, enum: ['Routine', 'Urgent', 'Emergency'], default: 'Routine' },
  department: String,
  unitNumber: { type: Number, default: 1 },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now },
});

const User = mongoose.model('User', userSchema);
const Resource = mongoose.model('Resource', resourceSchema);
const Booking = mongoose.model('Booking', bookingSchema);

// --- Helper function ---
function parseBookingDate(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null;
  const dt = new Date(`${dateStr}T${timeStr}`);
  return isNaN(dt.getTime()) ? null : dt;
}

// --- API Router ---
const apiRouter = express.Router();
app.use('/api', apiRouter);

// API 404 handler
app.all('/api/*', (req, res) => {
  console.log(`API 404 Catch-all: ${req.method} ${req.url}`);
  res.status(404).json({ 
    error: "Not Found",
    message: `API route ${req.method} ${req.url} not found on this server.`,
    requestedUrl: req.url,
    method: req.method,
    timestamp: new Date().toISOString()
  });
});

// Root ping
app.get('/ping', (req, res) => {
  console.log('Root ping hit');
  res.json({ pong: true, location: 'root' });
});

app.get('/test-express', (req, res) => {
  console.log('Test express route hit');
  res.json({ ok: true, message: 'Express is working' });
});

// --- Auth ---
apiRouter.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ name, email, password: hashedPassword, role });
    await user.save();
    res.status(201).json({ message: 'User registered' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

apiRouter.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const token = jwt.sign({ id: user._id, role: user.role, name: user.name }, JWT_SECRET);
    res.json({ token, user: { id: user._id, name: user.name, role: user.role, email: user.email } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// --- Resources ---
apiRouter.get('/resources', authenticate, async (req, res) => {
  try {
    const { startDate, startTime, endDate, endTime } = req.query;
    let resources = await Resource.find();

    if (startDate && startTime && endDate && endTime) {
      const start = parseBookingDate(startDate, startTime);
      const end = parseBookingDate(endDate, endTime);
      if (!start || !end) return res.status(400).json({ message: 'Invalid start or end date/time' });

      const busyBookings = await Booking.find({ status: 'approved' });

      const busyResourceIds = busyBookings
        .filter(b => b.resource && b.startDate && b.startTime && b.endDate && b.endTime)
        .filter(b => {
          const bStart = parseBookingDate(b.startDate, b.startTime);
          const bEnd = parseBookingDate(b.endDate, b.endTime);
          if (!bStart || !bEnd) return false;
          return (bStart < end && bStart >= start) ||
                 (bEnd > start && bEnd <= end) ||
                 (bStart <= start && bEnd >= end);
        })
        .map(b => b.resource.toString());

      resources = resources.map(r => {
        const rObj = r.toObject();
        rObj.isBusy = busyResourceIds.includes(r._id.toString());
        return rObj;
      });
    }

    res.json(resources);
  } catch (err) {
    console.error('Error fetching resources:', err);
    res.status(500).json({ message: err.message });
  }
});

apiRouter.post('/resources', authenticate, isAdmin, async (req, res) => {
  try {
    const resource = new Resource(req.body);
    await resource.save();
    res.status(201).json(resource);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

apiRouter.put('/resources/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const resource = await Resource.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(resource);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

apiRouter.delete('/resources/:id', authenticate, isAdmin, async (req, res) => {
  try {
    await Resource.findByIdAndDelete(req.params.id);
    res.json({ message: 'Resource deleted' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// --- Bookings ---
apiRouter.get('/bookings', authenticate, async (req, res) => {
  try {
    let query = {};
    if (req.user?.role !== 'admin') query = { user: req.user.id };
    const bookings = await Booking.find(query).populate('resource').populate('user', 'name email');
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.get('/bookings/pending', authenticate, isAdmin, async (req, res) => {
  try {
    const bookings = await Booking.find({ status: 'pending' }).populate('resource').populate('user', 'name email role');
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.get('/bookings/history', authenticate, isAdmin, async (req, res) => {
  try {
    const bookings = await Booking.find({ status: { $ne: 'pending' } })
      .populate('resource')
      .populate('user', 'name email role')
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.post('/bookings', authenticate, async (req, res) => {
  try {
    const { resource: resourceId, startDate, startTime, endDate, endTime, purpose, unitNumber, priority, patientId, department } = req.body;

    const start = parseBookingDate(startDate, startTime);
    const end = parseBookingDate(endDate, endTime);
    if (!start || !end) return res.status(400).json({ message: 'Invalid start or end date/time' });

    const unit = unitNumber || 1;

    const allBookings = await Booking.find({ resource: resourceId, unitNumber: unit, status: 'approved' });

    const overlap = allBookings.find(b => {
      const bStart = parseBookingDate(b.startDate, b.startTime);
      const bEnd = parseBookingDate(b.endDate, b.endTime);
      if (!bStart || !bEnd) return false;
      return (bStart < end && bStart >= start) ||
             (bEnd > start && bEnd <= end) ||
             (bStart <= start && bEnd >= end);
    });

    if (overlap) {
      const overlapEnd = parseBookingDate(overlap.endDate, overlap.endTime);
      if (!overlapEnd) return res.status(400).json({ message: 'Invalid overlap end date/time' });

      const duration = end - start;
      const suggestedStart = new Date(overlapEnd.getTime() + 60000);
      const suggestedEnd = new Date(suggestedStart.getTime() + duration);

      const suggestedSlot = {
        startDate: suggestedStart.toISOString().split('T')[0],
        startTime: suggestedStart.toTimeString().substring(0,5),
        endDate: suggestedEnd.toISOString().split('T')[0],
        endTime: suggestedEnd.toTimeString().substring(0,5)
      };

      return res.status(409).json({
        message: 'Resource already booked for this time slot.',
        suggestedSlot
      });
    }

    const resource = await Resource.findById(resourceId);
    if (!resource) return res.status(404).json({ message: 'Resource not found' });

    const status = resource.isCritical ? 'pending' : 'approved';

    const booking = new Booking({
      resource: resourceId,
      user: req.user.id,
      startDate,
      startTime,
      endDate,
      endTime,
      purpose,
      patientId,
      priority,
      department,
      unitNumber: unit,
      status
    });

    await booking.save();
    res.status(201).json(booking);
  } catch (err) {
    console.error('Error creating booking:', err);
    res.status(400).json({ message: err.message });
  }
});

apiRouter.patch('/bookings/:id/status', authenticate, isAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const booking = await Booking.findByIdAndUpdate(req.params.id, { status, approvedBy: req.user.id }, { new: true });
    res.json(booking);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// --- Stats ---
apiRouter.get('/stats/utilization', authenticate, isAdmin, async (req, res) => {
  try {
    const allBookings = await Booking.find({ status: 'approved' });
    const statsMap = {};

    allBookings.forEach(b => {
      const start = parseBookingDate(b.startDate, b.startTime);
      const end = parseBookingDate(b.endDate, b.endTime);
      if (!start || !end) return;
      const hours = (end - start) / 3600000; // milliseconds to hours

      const resId = b.resource.toString();
      if (!statsMap[resId]) statsMap[resId] = { totalHours: 0, count: 0 };
      statsMap[resId].totalHours += hours;
      statsMap[resId].count += 1;
    });

    const stats = [];
    for (const resId in statsMap) {
      const resource = await Resource.findById(resId);
      if (resource) {
        stats.push({
          _id: resId,
          totalHours: statsMap[resId].totalHours,
          count: statsMap[resId].count,
          resource
        });
      }
    }

    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

apiRouter.get('/stats/peak-usage', authenticate, isAdmin, async (req, res) => {
  try {
    const allBookings = await Booking.find({ status: 'approved' });
    const hourCounts = {};

    allBookings.forEach(b => {
      const start = parseBookingDate(b.startDate, b.startTime);
      if (!start) return;
      const hour = start.getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });

    const stats = Object.keys(hourCounts).map(hour => ({
      _id: parseInt(hour),
      count: hourCounts[hour]
    })).sort((a, b) => a._id - b._id);

    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

apiRouter.get('/stats/type-distribution', authenticate, isAdmin, async (req, res) => {
  try {
    const allResources = await Resource.find();
    const typeMap = {};

    allResources.forEach(r => {
      typeMap[r.type] = (typeMap[r.type] || 0) + 1;
    });

    const stats = Object.keys(typeMap).map(type => ({
      _id: type,
      count: typeMap[type]
    }));

    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

apiRouter.get('/stats/booking-status', authenticate, isAdmin, async (req, res) => {
  try {
    const allBookings = await Booking.find();
    const statusMap = {};

    allBookings.forEach(b => {
      statusMap[b.status] = (statusMap[b.status] || 0) + 1;
    });

    const stats = Object.keys(statusMap).map(status => ({
      _id: status,
      count: statusMap[status]
    }));

    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

// --- Vite Integration ---
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  mongoose.connect(MONGODB_URI)
    .then(() => {
      console.log('Connected to MongoDB');
      app.listen(PORT, '0.0.0.0', () => console.log(`Server running on http://localhost:${PORT}`));
    })
    .catch(err => {
      console.error('MongoDB connection error:', err);
      app.listen(PORT, '0.0.0.0', () => console.log(`Server running on http://localhost:${PORT} (MongoDB failed)`));
    });
}

startServer();