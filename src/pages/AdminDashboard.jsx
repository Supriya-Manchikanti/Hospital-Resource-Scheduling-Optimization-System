import React, { useState, useEffect, useMemo } from 'react';
import { Container, Row, Col, Card, Table, Badge, Button, Modal, Form, Alert, Dropdown, Tabs, Tab, Nav } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext';
import { 
  Plus, 
  Settings, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Activity, 
  Bed, 
  Stethoscope, 
  Truck,
  MoreVertical,
  Edit,
  Trash2,
  Database,
  AlertTriangle,
  LayoutDashboard,
  List,
  CheckSquare,
  BarChart3,
  TrendingUp,
  PieChart as PieChartIcon,
  Search
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area
} from 'recharts';

const AdminDashboard = () => {
  const { token } = useAuth();
  const [resources, setResources] = useState([]);
  const [pendingBookings, setPendingBookings] = useState([]);
  const [utilizationStats, setUtilizationStats] = useState([]);
  const [peakUsageStats, setPeakUsageStats] = useState([]);
  const [typeStats, setTypeStats] = useState([]);
  const [statusStats, setStatusStats] = useState([]);
  const [historyBookings, setHistoryBookings] = useState([]);
  const [fetchError, setFetchError] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingResource, setEditingResource] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalError, setModalError] = useState(null);
  const [modalSuccess, setModalSuccess] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [newResource, setNewResource] = useState({
    name: '',
    type: 'OT',
    isCritical: false,
    description: '',
    status: 'available',
    totalQuantity: 1,
    maintenanceUnits: ''
  });

  const [debugInfo, setDebugInfo] = useState(null);

  const fetchData = async () => {
    if (!token) {
      console.log('No token available, skipping fetch');
      return;
    }
    setFetchError(null);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      const safeFetch = async (url) => {
        console.log(`Fetching ${url}...`);
        const r = await fetch(url, { headers });
        const contentType = r.headers.get('content-type');
        
        if (!r.ok) {
          const errorText = await r.text();
          console.error(`Fetch failed for ${url}: ${r.status} ${r.statusText}`, errorText);
          let errorMessage = `Error ${r.status}: ${r.statusText}`;
          if (contentType && contentType.includes('application/json')) {
            try {
              const errorJson = JSON.parse(errorText);
              errorMessage = errorJson.message || errorMessage;
            } catch (e) { /* ignore */ }
          }
          throw new Error(errorMessage);
        }

        if (contentType && contentType.includes('application/json')) {
          const data = await r.json();
          return data;
        } else {
          const text = await r.text();
          console.error(`Expected JSON for ${url} but got ${contentType}`, text.substring(0, 100));
          throw new Error(`Expected JSON from ${url} but received ${contentType || 'unknown content'}`);
        }
      };

      const [resData, pendingData, historyData, utilData, peakData, typeData, statusData] = await Promise.all([
        safeFetch('/api/resources'),
        safeFetch('/api/bookings/pending'),
        safeFetch('/api/bookings/history'),
        safeFetch('/api/stats/utilization'),
        safeFetch('/api/stats/peak-usage'),
        safeFetch('/api/stats/type-distribution'),
        safeFetch('/api/stats/booking-status')
      ]);

      setResources(Array.isArray(resData) ? resData : []);
      setPendingBookings(Array.isArray(pendingData) ? pendingData : []);
      setHistoryBookings(Array.isArray(historyData) ? historyData : []);
      setUtilizationStats(Array.isArray(utilData) ? utilData : []);
      setPeakUsageStats(Array.isArray(peakData) ? peakData : []);
      setTypeStats(Array.isArray(typeData) ? typeData : []);
      setStatusStats(Array.isArray(statusData) ? statusData : []);
    } catch (err) {
      console.error('Error fetching admin data:', err);
      setFetchError(err.message);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const filteredResources = useMemo(() => {
    return resources.filter(res => 
      (res.name || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
      (res.type || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [resources, searchTerm]);

  const handleSeedData = async () => {
    try {
      const response = await fetch('/api/seed', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        fetchData();
      }
    } catch (err) {
      console.error('Error seeding data:', err);
    }
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    setModalError(null);
    setModalSuccess(null);
    setIsSaving(true);
    try {
      const url = editingResource ? `/api/resources/${editingResource._id}` : '/api/resources';
      const method = editingResource ? 'PUT' : 'POST';
      
      // Process maintenanceUnits if it's a string
      const processedResource = {
        ...newResource,
        maintenanceUnits: typeof newResource.maintenanceUnits === 'string' 
          ? newResource.maintenanceUnits.split(',').map(u => parseInt(u.trim())).filter(u => !isNaN(u))
          : newResource.maintenanceUnits
      };
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(processedResource)
      });
      if (response.ok) {
        setModalSuccess(`Resource ${editingResource ? 'updated' : 'registered'} successfully!`);
        setTimeout(() => {
          setShowAddModal(false);
          setEditingResource(null);
          setNewResource({ name: '', type: 'OT', isCritical: false, description: '', status: 'available', totalQuantity: 1, maintenanceUnits: '' });
          setModalSuccess(null);
          fetchData();
        }, 1500);
      } else {
        const errorText = await response.text();
        let errorMessage = 'Failed to save resource';
        try {
          const errorJson = JSON.parse(errorText);
          errorMessage = errorJson.message || errorMessage;
        } catch (e) {
          // Not JSON
        }
        setModalError(errorMessage);
      }
    } catch (err) {
      console.error('Error saving resource:', err);
      setModalError(err.message || 'An error occurred while saving the resource');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteResource = async (id) => {
    if (!window.confirm('Are you sure you want to delete this resource?')) return;
    try {
      const response = await fetch(`/api/resources/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        fetchData();
      }
    } catch (err) {
      console.error('Error deleting resource:', err);
    }
  };

  const handleToggleStatus = async (resource, newStatus) => {
    try {
      const response = await fetch(`/api/resources/${resource._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ ...resource, status: newStatus })
      });
      if (response.ok) {
        fetchData();
      }
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const handleUpdateBookingStatus = async (id, status) => {
    try {
      const response = await fetch(`/api/bookings/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      if (response.ok) {
        fetchData();
      }
    } catch (err) {
      console.error('Error updating booking:', err);
    }
  };

  const COLORS = ['#0d6efd', '#198754', '#ffc107', '#dc3545', '#6610f2', '#6f42c1', '#e83e8c', '#fd7e14'];

  const getIcon = (type) => {
    switch (type) {
      case 'OT': return <Activity className="text-danger" />;
      case 'ICU': return <Bed className="text-primary" />;
      case 'Diagnostic': return <Stethoscope className="text-success" />;
      case 'Ambulance': return <Truck className="text-warning" />;
      default: return <Settings />;
    }
  };

  const checkApi = async () => {
    setDebugInfo({ loading: true });
    try {
      const results = {};
      
      const testRes = await fetch('/test-express');
      results.testStatus = testRes.status;
      results.testType = testRes.headers.get('content-type');
      if (results.testType?.includes('application/json')) {
        results.testData = await testRes.json();
      } else {
        results.testText = (await testRes.text()).substring(0, 100);
      }

      const pingRootRes = await fetch('/ping');
      results.pingRootStatus = pingRootRes.status;
      results.pingRootType = pingRootRes.headers.get('content-type');
      if (results.pingRootType?.includes('application/json')) {
        results.pingRootData = await pingRootRes.json();
      }

      const pingApiRes = await fetch('/api/ping');
      results.pingApiStatus = pingApiRes.status;
      results.pingApiType = pingApiRes.headers.get('content-type');
      if (results.pingApiType?.includes('application/json')) {
        results.pingApiData = await pingApiRes.json();
      }
      
      const healthRes = await fetch('/api/health');
      results.healthStatus = healthRes.status;
      results.healthType = healthRes.headers.get('content-type');
      if (results.healthType?.includes('application/json')) {
        results.healthData = await healthRes.json();
      } else {
        results.healthText = (await healthRes.text()).substring(0, 100);
      }
      
      const routesRes = await fetch('/api/debug/routes');
      results.routesStatus = routesRes.status;
      results.routesType = routesRes.headers.get('content-type');
      if (results.routesType?.includes('application/json')) {
        results.routesData = await routesRes.json();
      } else {
        results.routesText = (await routesRes.text()).substring(0, 100);
      }
      
      const resourcesRes = await fetch('/api/resources', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      results.resourcesStatus = resourcesRes.status;
      results.resourcesType = resourcesRes.headers.get('content-type');
      if (results.resourcesType?.includes('application/json')) {
        results.resourcesData = await resourcesRes.json();
      } else {
        results.resourcesText = (await resourcesRes.text()).substring(0, 100);
      }
      
      setDebugInfo(results);
    } catch (err) {
      setDebugInfo({ error: err.message });
    }
  };

  return (
    <Container fluid className="py-4 px-lg-5">
      {fetchError && (
        <Alert variant="danger" onClose={() => setFetchError(null)} dismissible className="shadow-sm border-0 mb-4">
          <Alert.Heading className="h6 fw-bold">Dashboard Sync Error</Alert.Heading>
          <p className="mb-0 small">{fetchError}. Please try refreshing the page or checking your connection.</p>
          <Button variant="link" size="sm" className="p-0 text-danger mt-2" onClick={checkApi}>
            Run Connection Diagnostics
          </Button>
        </Alert>
      )}

      {debugInfo && (
        <Alert variant="info" onClose={() => setDebugInfo(null)} dismissible className="shadow-sm border-0 mb-4">
          <Alert.Heading className="h6 fw-bold">API Diagnostics</Alert.Heading>
          <div className="mt-2 p-2 bg-white rounded border small font-monospace" style={{ maxHeight: '300px', overflow: 'auto' }}>
            <div className="row g-2">
              <div className="col-md-6">
                <div>/test-express: {debugInfo.testStatus} ({debugInfo.testType})</div>
                <div>/ping (root): {debugInfo.pingRootStatus} ({debugInfo.pingRootType})</div>
                <div>/api/ping: {debugInfo.pingApiStatus} ({debugInfo.pingApiType})</div>
              </div>
              <div className="col-md-6">
                <div>/api/health: {debugInfo.healthStatus} ({debugInfo.healthType})</div>
                <div>/api/debug/routes: {debugInfo.routesStatus} ({debugInfo.routesType})</div>
                <div>/api/resources: {debugInfo.resourcesStatus} ({debugInfo.resourcesType})</div>
              </div>
            </div>
            {debugInfo.routesData && (
              <div className="mt-2 text-primary border-top pt-1">
                <strong>API Routes:</strong> {JSON.stringify(debugInfo.routesData)}
              </div>
            )}
            {debugInfo.resourcesType?.includes('text/html') && (
              <div className="mt-2 text-danger border-top pt-1">
                <strong>CRITICAL:</strong> /api/resources returned HTML! This means it's hitting the SPA fallback.
              </div>
            )}
            <div className="mt-2 border-top pt-1">
              <strong>Full JSON:</strong>
              <pre className="mt-1 mb-0" style={{ fontSize: '10px' }}>{JSON.stringify(debugInfo, null, 2)}</pre>
            </div>
          </div>
        </Alert>
      )}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4 gap-3">
        <div>
          <h2 className="fw-bold mb-1 text-primary">MedSync Admin Command</h2>
          <p className="text-muted mb-0">Centralized Resource Optimization & Scheduling Control</p>
        </div>
        <div className="d-flex gap-2">
          <Button variant="outline-secondary" onClick={fetchData} className="d-flex align-items-center shadow-sm">
            <Clock size={18} className="me-2" /> Refresh
          </Button>
          <Button variant="outline-primary" onClick={handleSeedData} className="d-flex align-items-center shadow-sm">
            <Database size={18} className="me-2" /> Seed Demo Data
          </Button>
          <Button variant="primary" className="d-flex align-items-center shadow-sm" onClick={() => {
            setEditingResource(null);
            setNewResource({ name: '', type: 'OT', isCritical: false, description: '', status: 'available', totalQuantity: 1, maintenanceUnits: '' });
            setShowAddModal(true);
          }}>
            <Plus size={18} className="me-2" /> Add Resource
          </Button>
        </div>
      </div>

      <Row className="g-4 mb-4">
        <Col md={3}>
          <Card className="border-0 shadow-sm h-100 bg-primary text-white">
            <Card.Body className="d-flex flex-column justify-content-center py-4">
              <h6 className="text-white-50 text-uppercase small fw-bold mb-2">Total Resources</h6>
              <h2 className="fw-bold mb-0">{resources.length}</h2>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="border-0 shadow-sm h-100 bg-warning text-dark">
            <Card.Body className="d-flex flex-column justify-content-center py-4">
              <h6 className="text-dark-50 text-uppercase small fw-bold mb-2">Pending Approvals</h6>
              <h2 className="fw-bold mb-0">{pendingBookings.length}</h2>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="border-0 shadow-sm h-100 bg-success text-white">
            <Card.Body className="d-flex flex-column justify-content-center py-4">
              <h6 className="text-white-50 text-uppercase small fw-bold mb-2">Active Bookings</h6>
              <h2 className="fw-bold mb-0">
                {statusStats.find(s => s._id === 'approved')?.count || 0}
              </h2>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="border-0 shadow-sm h-100 bg-danger text-white">
            <Card.Body className="d-flex flex-column justify-content-center py-4">
              <h6 className="text-white-50 text-uppercase small fw-bold mb-2">In Maintenance</h6>
              <h2 className="fw-bold mb-0">
                {resources.filter(r => r.status === 'maintenance').length}
              </h2>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Tabs defaultActiveKey="analytics" className="mb-4 border-0 custom-tabs">
        <Tab eventKey="analytics" title={<span className="d-flex align-items-center"><BarChart3 size={18} className="me-2" /> Analytics</span>}>
          <Row className="g-4 mb-4">
            <Col md={4}>
              <Card className="border-0 shadow-sm bg-light">
                <Card.Body className="d-flex align-items-center">
                  <div className="p-3 bg-white rounded-circle shadow-sm me-3">
                    <TrendingUp size={24} className="text-primary" />
                  </div>
                  <div>
                    <h6 className="text-muted small text-uppercase mb-1">Most Utilized</h6>
                    <h5 className="fw-bold mb-0">
                      {utilizationStats.length > 0 
                        ? utilizationStats.reduce((prev, current) => (prev.totalHours > current.totalHours) ? prev : current).resource.name 
                        : 'N/A'}
                    </h5>
                  </div>
                </Card.Body>
              </Card>
            </Col>
            <Col md={4}>
              <Card className="border-0 shadow-sm bg-light">
                <Card.Body className="d-flex align-items-center">
                  <div className="p-3 bg-white rounded-circle shadow-sm me-3">
                    <Clock size={24} className="text-info" />
                  </div>
                  <div>
                    <h6 className="text-muted small text-uppercase mb-1">Peak Hour</h6>
                    <h5 className="fw-bold mb-0">
                      {peakUsageStats.length > 0 
                        ? `${peakUsageStats.reduce((prev, current) => (prev.count > current.count) ? prev : current)._id}:00` 
                        : 'N/A'}
                    </h5>
                  </div>
                </Card.Body>
              </Card>
            </Col>
            <Col md={4}>
              <Card className="border-0 shadow-sm bg-light">
                <Card.Body className="d-flex align-items-center">
                  <div className="p-3 bg-white rounded-circle shadow-sm me-3">
                    <PieChartIcon size={24} className="text-success" />
                  </div>
                  <div>
                    <h6 className="text-muted small text-uppercase mb-1">Top Category</h6>
                    <h5 className="fw-bold mb-0">
                      {typeStats.length > 0 
                        ? typeStats.reduce((prev, current) => (prev.count > current.count) ? prev : current)._id 
                        : 'N/A'}
                    </h5>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Row className="g-4">
            <Col lg={8}>
              <Card className="border-0 shadow-sm mb-4">
                <Card.Header className="bg-white fw-bold border-0 pt-3 d-flex align-items-center">
                  <TrendingUp size={18} className="me-2 text-primary" /> Resource Utilization (Total Hours)
                </Card.Header>
                <Card.Body>
                  <div style={{ width: '100%', height: 350 }}>
                    <ResponsiveContainer>
                      <AreaChart data={utilizationStats}>
                        <defs>
                          <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0d6efd" stopOpacity={0.1}/>
                            <stop offset="95%" stopColor="#0d6efd" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                        <XAxis dataKey="resource.name" axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                        <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                        <Tooltip 
                          contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                        />
                        <Area type="monotone" dataKey="totalHours" stroke="#0d6efd" fillOpacity={1} fill="url(#colorHours)" strokeWidth={3} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Card.Body>
              </Card>

              <Card className="border-0 shadow-sm">
                <Card.Header className="bg-white fw-bold border-0 pt-3 d-flex align-items-center">
                  <PieChartIcon size={18} className="me-2 text-info" /> Peak Usage Hours (24h)
                </Card.Header>
                <Card.Body>
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <BarChart data={peakUsageStats}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                        <XAxis dataKey="_id" axisLine={false} tickLine={false} tickFormatter={(val) => `${val}:00`} />
                        <YAxis axisLine={false} tickLine={false} />
                        <Tooltip cursor={{fill: '#f8f9fa'}} />
                        <Bar dataKey="count" fill="#0dcaf0" radius={[4, 4, 0, 0]} barSize={30} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card.Body>
              </Card>
            </Col>

            <Col lg={4}>
              <Card className="border-0 shadow-sm mb-4">
                <Card.Header className="bg-white fw-bold border-0 pt-3 d-flex align-items-center">
                  <PieChartIcon size={18} className="me-2 text-success" /> Resource Type Mix
                </Card.Header>
                <Card.Body>
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={typeStats}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={5}
                          dataKey="count"
                          nameKey="_id"
                        >
                          {typeStats.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend verticalAlign="bottom" height={36}/>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </Card.Body>
              </Card>

              <Card className="border-0 shadow-sm">
                <Card.Header className="bg-white fw-bold border-0 pt-3 d-flex align-items-center">
                  <Activity size={18} className="me-2 text-danger" /> Booking Status Distribution
                </Card.Header>
                <Card.Body>
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={statusStats}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={5}
                          dataKey="count"
                          nameKey="_id"
                        >
                          {statusStats.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry._id === 'approved' ? '#198754' : entry._id === 'pending' ? '#ffc107' : '#dc3545'} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend verticalAlign="bottom" height={36}/>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Tab>

        <Tab eventKey="approvals" title={<span className="d-flex align-items-center"><CheckSquare size={18} className="me-2" /> Approvals <Badge bg="warning" text="dark" className="ms-2">{pendingBookings.length}</Badge></span>}>
          <Card className="border-0 shadow-sm">
            <Card.Body className="p-0">
              <Table responsive hover className="mb-0 align-middle">
                <thead className="bg-light">
                  <tr>
                    <th className="border-0 ps-4 py-3 small text-uppercase text-muted">Resource</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Unit #</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Requested By</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Patient & Priority</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Time Slot</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Purpose</th>
                    <th className="border-0 pe-4 py-3 text-end small text-uppercase text-muted">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingBookings.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-5 text-muted">No pending requests at the moment.</td></tr>
                  ) : (
                    pendingBookings.map(booking => (
                      <tr key={booking._id}>
                        <td className="ps-4">
                          <div className="d-flex align-items-center">
                            <div className="p-2 bg-light rounded me-3">
                              {getIcon(booking.resource?.type)}
                            </div>
                            <div>
                              <div className="fw-bold">{booking.resource?.name}</div>
                              {booking.resource?.isCritical && <Badge bg="danger-subtle" text="danger" className="x-small">CRITICAL</Badge>}
                            </div>
                          </div>
                        </td>
                        <td>
                          <Badge bg="secondary" className="rounded-pill">Unit {booking.unitNumber || 1}</Badge>
                        </td>
                        <td>
                          <div className="fw-medium">{booking.user?.name}</div>
                          <div className="text-muted small">{booking.department || booking.user?.role}</div>
                        </td>
                        <td>
                          <div className="fw-bold small">{booking.patientId || 'N/A'}</div>
                          <Badge bg={booking.priority === 'Emergency' ? 'danger' : booking.priority === 'Urgent' ? 'warning' : 'info'} className="x-small">
                            {booking.priority}
                          </Badge>
                        </td>
                        <td>
                          <div className="small fw-bold text-primary">
                            {booking.startDate} {booking.startTime}
                          </div>
                          <div className="small text-muted">
                            to {booking.endDate} {booking.endTime}
                          </div>
                        </td>
                        <td className="small text-muted" style={{ maxWidth: '200px' }}>{booking.purpose}</td>
                        <td className="pe-4 text-end">
                          <Button 
                            variant="success" 
                            size="sm" 
                            className="me-2 rounded-pill px-3"
                            onClick={() => handleUpdateBookingStatus(booking._id, 'approved')}
                          >
                            <CheckCircle size={14} className="me-1" /> Approve
                          </Button>
                          <Button 
                            variant="outline-danger" 
                            size="sm"
                            className="rounded-pill px-3"
                            onClick={() => handleUpdateBookingStatus(booking._id, 'rejected')}
                          >
                            <XCircle size={14} className="me-1" /> Reject
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Tab>

        <Tab eventKey="inventory" title={<span className="d-flex align-items-center"><List size={18} className="me-2" /> Inventory</span>}>
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-white border-0 pt-3">
              <Row className="align-items-center">
                <Col>
                  <div className="input-group input-group-sm" style={{ maxWidth: '300px' }}>
                    <span className="input-group-text bg-white border-end-0"><Search size={14} /></span>
                    <Form.Control 
                      placeholder="Search inventory..." 
                      className="border-start-0"
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                    />
                  </div>
                </Col>
              </Row>
            </Card.Header>
            <Card.Body className="p-0">
              <Table responsive hover className="mb-0 align-middle">
                <thead className="bg-light">
                  <tr>
                    <th className="border-0 ps-4 py-3 small text-uppercase text-muted">Resource</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Type</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Capacity</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Criticality</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Current Status</th>
                    <th className="border-0 pe-4 py-3 text-end small text-uppercase text-muted">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredResources.length === 0 ? (
                    <tr><td colSpan={5} className="text-center py-5 text-muted">No resources found matching your search.</td></tr>
                  ) : (
                    filteredResources.map(res => (
                      <tr key={res._id}>
                        <td className="ps-4">
                          <div className="fw-bold">{res.name}</div>
                          <div className="text-muted x-small">{res.description}</div>
                          {res.maintenanceUnits && res.maintenanceUnits.length > 0 && (
                            <div className="text-warning x-small mt-1">
                              <AlertTriangle size={10} className="me-1" />
                              Units under maintenance: {res.maintenanceUnits.join(', ')}
                            </div>
                          )}
                        </td>
                        <td><Badge bg="light" text="dark" className="border">{res.type}</Badge></td>
                        <td>
                          <div className="small fw-bold">{res.totalQuantity || 1} Units</div>
                        </td>
                        <td>
                          {res.isCritical ? (
                            <Badge bg="danger-subtle" text="danger" className="border border-danger-subtle">Critical</Badge>
                          ) : (
                            <Badge bg="info-subtle" text="info" className="border border-info-subtle">Standard</Badge>
                          )}
                        </td>
                        <td>
                          <Dropdown>
                            <Dropdown.Toggle 
                              variant={res.status === 'available' ? 'success' : res.status === 'maintenance' ? 'warning' : 'danger'} 
                              size="sm" 
                              className="rounded-pill px-3"
                            >
                              {res.status.toUpperCase()}
                            </Dropdown.Toggle>
                            <Dropdown.Menu className="shadow-sm border-0">
                              <Dropdown.Item onClick={() => handleToggleStatus(res, 'available')}>Set Available</Dropdown.Item>
                              <Dropdown.Item onClick={() => handleToggleStatus(res, 'maintenance')}>Set Maintenance</Dropdown.Item>
                              <Dropdown.Item onClick={() => handleToggleStatus(res, 'blocked')}>Set Blocked</Dropdown.Item>
                            </Dropdown.Menu>
                          </Dropdown>
                        </td>
                        <td className="pe-4 text-end">
                          <Dropdown align="end">
                            <Dropdown.Toggle variant="link" className="text-muted p-0 no-caret">
                              <MoreVertical size={18} />
                            </Dropdown.Toggle>
                            <Dropdown.Menu className="shadow-sm border-0">
                              <Dropdown.Item onClick={() => {
                                setEditingResource(res);
                                setNewResource({ ...res });
                                setShowAddModal(true);
                              }}>
                                <Edit size={14} className="me-2" /> Edit Details
                              </Dropdown.Item>
                              <Dropdown.Divider />
                              <Dropdown.Item className="text-danger" onClick={() => handleDeleteResource(res._id)}>
                                <Trash2 size={14} className="me-2" /> Delete Resource
                              </Dropdown.Item>
                            </Dropdown.Menu>
                          </Dropdown>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Tab>
        <Tab eventKey="history" title={<span className="d-flex align-items-center"><Clock size={18} className="me-2" /> History</span>}>
          <Card className="border-0 shadow-sm">
            <Card.Body className="p-0">
              <Table responsive hover className="mb-0 align-middle">
                <thead className="bg-light">
                  <tr>
                    <th className="border-0 ps-4 py-3 small text-uppercase text-muted">Resource</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Unit #</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Requester</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Patient & Priority</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Time Slot</th>
                    <th className="border-0 py-3 small text-uppercase text-muted">Status</th>
                    <th className="border-0 pe-4 py-3 text-end small text-uppercase text-muted">Decision Date</th>
                  </tr>
                </thead>
                <tbody>
                  {historyBookings.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-5 text-muted">No historical records found.</td></tr>
                  ) : (
                    historyBookings.map(booking => (
                      <tr key={booking._id}>
                        <td className="ps-4">
                          <div className="fw-bold">{booking.resource?.name || 'Deleted Resource'}</div>
                          <div className="text-muted x-small">{booking.resource?.type}</div>
                        </td>
                        <td>
                          <Badge bg="secondary-subtle" text="secondary" className="rounded-pill">Unit {booking.unitNumber || 1}</Badge>
                        </td>
                        <td>
                          <div className="fw-medium">{booking.user?.name}</div>
                          <div className="text-muted small">{booking.department || booking.user?.role}</div>
                        </td>
                        <td>
                          <div className="fw-bold small">{booking.patientId || 'N/A'}</div>
                          <Badge bg={booking.priority === 'Emergency' ? 'danger' : booking.priority === 'Urgent' ? 'warning' : 'info'} className="x-small">
                            {booking.priority}
                          </Badge>
                        </td>
                        <td>
                          <div className="small">
                            {booking.startDate} {booking.startTime}
                            // ADDED TO THE TABLE ROW:
{booking.hasConflict && (
  <div className="text-danger x-small mt-1 fw-bold">
    <AlertTriangle size={10} className="me-1" />
    CONFLICT DETECTED
  </div>
)}
                          </div>
                        </td>
                        <td>
                          <Badge bg={booking.status === 'approved' ? 'success' : booking.status === 'rejected' ? 'danger' : 'secondary'} className="text-uppercase">
                            {booking.status}
                          </Badge>
                        </td>
                        <td className="pe-4 text-end text-muted small">
                          {new Date(booking.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Tab>
      </Tabs>

      {/* Add/Edit Resource Modal */}
      <Modal show={showAddModal} onHide={() => {
        if (!isSaving) {
          setShowAddModal(false);
          setModalError(null);
          setModalSuccess(null);
        }
      }} centered>
        <Modal.Header closeButton className="border-0">
          <Modal.Title className="fw-bold">{editingResource ? 'Update Resource Details' : 'Register New Resource'}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleAddResource}>
          <Modal.Body className="pt-0">
            {modalError && <Alert variant="danger" className="border-0 shadow-sm mb-3">{modalError}</Alert>}
            {modalSuccess && <Alert variant="success" className="border-0 shadow-sm mb-3">{modalSuccess}</Alert>}
            
            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Resource Name</Form.Label>
              <Form.Control 
                type="text" 
                required 
                placeholder="Enter a unique name for this resource"
                value={newResource.name}
                onChange={e => setNewResource({...newResource, name: e.target.value})}
              />
            </Form.Group>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-bold">Resource Category</Form.Label>
                  <Form.Select 
                    value={newResource.type}
                    onChange={e => setNewResource({...newResource, type: e.target.value})}
                  >
                    <option value="OT">Operation Theatre</option>
                    <option value="ICU">ICU Bed</option>
                    <option value="Diagnostic">Diagnostic Machine</option>
                    <option value="Ambulance">Ambulance</option>
                    <option value="Ward">Ward</option>
                    <option value="General">General Resource</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-bold">Operational Status</Form.Label>
                  <Form.Select 
                    value={newResource.status}
                    onChange={e => setNewResource({...newResource, status: e.target.value})}
                  >
                    <option value="available">Available</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="blocked">Blocked</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-bold">Total Units (Quantity)</Form.Label>
                  <Form.Control 
                    type="number" 
                    min="1"
                    required 
                    value={newResource.totalQuantity}
                    onChange={e => setNewResource({...newResource, totalQuantity: parseInt(e.target.value)})}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-bold">Units in Maintenance (IDs)</Form.Label>
                  <Form.Control 
                    type="text" 
                    placeholder="e.g. 1, 3, 5"
                    value={Array.isArray(newResource.maintenanceUnits) ? newResource.maintenanceUnits.join(', ') : newResource.maintenanceUnits}
                    onChange={e => setNewResource({...newResource, maintenanceUnits: e.target.value})}
                  />
                  <Form.Text className="x-small text-muted">Comma-separated unit numbers</Form.Text>
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <div className="p-3 bg-light rounded border">
                <Form.Check 
                  type="switch" 
                  id="critical-switch"
                  label={<span className="fw-bold text-danger">Critical Resource</span>}
                  description="Requires mandatory admin approval for all booking requests"
                  checked={newResource.isCritical}
                  onChange={e => setNewResource({...newResource, isCritical: e.target.checked})}
                />
                <small className="text-muted d-block mt-1 ps-4">Critical resources like OTs and ICUs require manual approval by an administrator.</small>
              </div>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small fw-bold">Resource Description</Form.Label>
              <Form.Control 
                as="textarea" 
                rows={3} 
                placeholder="Technical specifications, location, or special notes..."
                value={newResource.description}
                onChange={e => setNewResource({...newResource, description: e.target.value})}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="border-0 pb-4">
            <Button variant="light" className="px-4" onClick={() => setShowAddModal(false)} disabled={isSaving}>Cancel</Button>
            <Button variant="primary" type="submit" className="px-5 fw-bold shadow-sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : (editingResource ? 'Update Resource' : 'Register Resource')}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default AdminDashboard;
