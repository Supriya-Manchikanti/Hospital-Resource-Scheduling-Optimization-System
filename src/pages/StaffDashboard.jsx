import React, { useState, useEffect, useMemo } from 'react';
import { Container, Row, Col, Card, Table, Badge, Button, Modal, Form, Alert, ListGroup, InputGroup, Nav } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext';
import { 
  Calendar, 
  Clock, 
  Activity, 
  Bed, 
  Stethoscope, 
  Truck,
  AlertCircle,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Timer,
  Plus
} from 'lucide-react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts';

const StaffDashboard = () => {
  const { token, user } = useAuth();
  const [resources, setResources] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedResource, setSelectedResource] = useState(null);
  const [bookingData, setBookingData] = useState({
    startDate: '',
    startTime: '',
    endDate: '',
    endTime: '',
    purpose: '',
    patientId: '',
    priority: 'Routine',
    department: '',
    unitNumber: 1
  });
  const [error, setError] = useState(null);
  const [optimization, setOptimization] = useState(null);
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [activeTab, setActiveTab] = useState('resources');
  const [successMessage, setSuccessMessage] = useState(null);
  
  // Availability Filter
  const [availabilityFilter, setAvailabilityFilter] = useState({
    startDate: '',
    startTime: '',
    endDate: '',
    endTime: ''
  });

  const fetchData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      let resourceUrl = '/api/resources';
      if (availabilityFilter.startDate && availabilityFilter.startTime && availabilityFilter.endDate && availabilityFilter.endTime) {
        resourceUrl += `?startDate=${availabilityFilter.startDate}&startTime=${availabilityFilter.startTime}&endDate=${availabilityFilter.endDate}&endTime=${availabilityFilter.endTime}`;
      }

      const [resResponse, bookingResponse] = await Promise.all([
        fetch(resourceUrl, { headers }),
        fetch('/api/bookings', { headers })
      ]);

      if (!resResponse.ok || !bookingResponse.ok) {
        throw new Error('Failed to fetch data from server');
      }

      const resData = await resResponse.json();
      const bookingDataResponse = await bookingResponse.json();

      setResources(Array.isArray(resData) ? resData : []);
      setMyBookings(Array.isArray(bookingDataResponse) ? bookingDataResponse : []);
      setError(null);
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Could not load dashboard data. Please check if the server is running.');
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const personalStats = useMemo(() => {
    const total = myBookings.length;
    const approved = myBookings.filter(b => b.status === 'approved').length;
    const pending = myBookings.filter(b => b.status === 'pending').length;
    const rejected = myBookings.filter(b => b.status === 'rejected').length;
    
    // Group by resource type
    const byType = myBookings.reduce((acc, b) => {
      const type = b.resource?.type || 'Unknown';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {});

    const typeData = Object.keys(byType).map(key => ({ name: key, value: byType[key] }));

    return { total, approved, pending, rejected, typeData };
  }, [myBookings]);

  const filteredResources = useMemo(() => {
    return resources.filter(res => {
      const matchesSearch = (res.name || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
                     (res.description || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchesType = typeFilter === 'All' || res.type === typeFilter;
      const matchesStatus = statusFilter === 'All' || res.status === statusFilter;
      return matchesSearch && matchesType && matchesStatus;
    });
  }, [resources, searchTerm, typeFilter, statusFilter]);

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setOptimization(null);

    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          resource: selectedResource?._id,
          ...bookingData
        })
      });

      const data = await response.json();

      if (response.ok) {
        const isCritical = data.status === 'pending';
        const msg = isCritical 
          ? `Request for ${selectedResource?.name || 'resource'} sent successfully! Waiting for Admin approval.`
          : `Successfully booked ${selectedResource?.name || 'resource'}! The slot is now available for your use.`;
        setSuccessMessage(msg);
        setShowBookingModal(false);
        fetchData();
        setTimeout(() => setSuccessMessage(null), 5000);
      } else if (response.status === 409) {
        setOptimization(data);
      } else {
        setError(data.message || 'Booking failed');
      }
    } catch (err) {
      setError('An error occurred');
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case 'OT': return <Activity className="text-danger" />;
      case 'ICU': return <Bed className="text-primary" />;
      case 'Diagnostic': return <Stethoscope className="text-success" />;
      case 'Ambulance': return <Truck className="text-warning" />;
      case 'Ward': return <Bed className="text-info" />;
      case 'General': return <Calendar className="text-secondary" />;
      default: return <Calendar />;
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'approved': return <Badge bg="success" pill><CheckCircle2 size={12} className="me-1" /> Approved</Badge>;
      case 'pending': return <Badge bg="warning" text="dark" pill><Timer size={12} className="me-1" /> Pending</Badge>;
      case 'rejected': return <Badge bg="danger" pill><XCircle size={12} className="me-1" /> Rejected</Badge>;
      default: return <Badge bg="secondary" pill>{status}</Badge>;
    }
  };

  return (
    <Container fluid className="py-4 px-lg-5">
      <div className="mb-4 d-flex justify-content-between align-items-end">
        <div>
          <h2 className="fw-bold mb-1 text-primary">MedSync Staff Portal</h2>
          <p className="text-muted mb-0">Logged in as: <span className="fw-bold">{user?.name}</span> ({user?.role})</p>
        </div>
        <div className="text-end d-none d-md-block">
          <Button variant="primary" size="sm" onClick={() => {
            setSelectedResource(null);
            setBookingData({
              startDate: availabilityFilter.startDate,
              startTime: availabilityFilter.startTime,
              endDate: availabilityFilter.endDate,
              endTime: availabilityFilter.endTime,
              purpose: '',
              patientId: '',
              priority: 'Routine',
              department: '',
              unitNumber: 1
            });
            setShowBookingModal(true);
          }} className="me-2 shadow-sm">
            <Plus size={14} className="me-1" /> New Request
          </Button>
          <Button variant="outline-secondary" size="sm" onClick={fetchData} className="me-2">
            <Clock size={14} className="me-1" /> Refresh
          </Button>
          <Badge bg="light" text="dark" className="border p-2">
            <Calendar size={14} className="me-1" /> {new Date().toLocaleDateString()}
          </Badge>
        </div>
      </div>

      {successMessage && (
        <Alert variant="success" className="border-0 shadow-sm mb-4 d-flex align-items-center" onClose={() => setSuccessMessage(null)} dismissible>
          <CheckCircle2 className="me-2" /> {successMessage}
        </Alert>
      )}

      {error && (
        <Alert variant="danger" className="border-0 shadow-sm mb-4 d-flex align-items-center" onClose={() => setError(null)} dismissible>
          <AlertCircle className="me-2" /> {error}
        </Alert>
      )}

      <Nav variant="pills" className="mb-4 bg-white p-2 rounded shadow-sm d-inline-flex">
        <Nav.Item>
          <Nav.Link 
            active={activeTab === 'resources'} 
            onClick={() => setActiveTab('resources')}
            className="px-4 py-2"
          >
            Resources
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link 
            active={activeTab === 'analytics'} 
            onClick={() => setActiveTab('analytics')}
            className="px-4 py-2"
          >
            My Analytics
          </Nav.Link>
        </Nav.Item>
      </Nav>

      {activeTab === 'resources' ? (
        <Row>
          <Col lg={8}>
            <Card className="border-0 shadow-sm mb-4">
              <Card.Body>
                <div className="mb-3">
                  <h6 className="fw-bold small text-uppercase text-muted mb-3 d-flex align-items-center">
                    <Search size={14} className="me-2" /> Search & Filters
                  </h6>
                  <Row className="g-3">
                    <Col md={5}>
                      <InputGroup>
                        <InputGroup.Text className="bg-white border-end-0">
                          <Search size={18} className="text-muted" />
                        </InputGroup.Text>
                        <Form.Control 
                          placeholder="Search resources..." 
                          className="border-start-0"
                          value={searchTerm}
                          onChange={e => setSearchTerm(e.target.value)}
                        />
                      </InputGroup>
                    </Col>
                    <Col md={3}>
                      <Form.Select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
                        <option value="All">All Types</option>
                        <option value="OT">Operation Theatre</option>
                        <option value="ICU">ICU Bed</option>
                        <option value="Diagnostic">Diagnostic</option>
                        <option value="Ambulance">Ambulance</option>
                        <option value="Ward">Ward</option>
                        <option value="General">General</option>
                      </Form.Select>
                    </Col>
                    <Col md={4}>
                      <Form.Select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                        <option value="All">All Status</option>
                        <option value="available">Available</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="blocked">Blocked</option>
                      </Form.Select>
                    </Col>
                  </Row>
                </div>

                <hr className="my-4 opacity-10" />

                <div>
                  <h6 className="fw-bold small text-uppercase text-muted mb-3 d-flex align-items-center">
                    <Clock size={14} className="me-2" /> Check Availability for Time Slot
                  </h6>
                  <Row className="g-3 align-items-end">
                    <Col md={3}>
                      <Form.Group>
                        <Form.Label className="x-small fw-bold">Start Date</Form.Label>
                        <Form.Control 
                          type="date" 
                          size="sm"
                          value={availabilityFilter.startDate}
                          onChange={e => setAvailabilityFilter({...availabilityFilter, startDate: e.target.value})}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={2}>
                      <Form.Group>
                        <Form.Label className="x-small fw-bold">Start Time</Form.Label>
                        <Form.Control 
                          type="time" 
                          size="sm"
                          value={availabilityFilter.startTime}
                          onChange={e => setAvailabilityFilter({...availabilityFilter, startTime: e.target.value})}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group>
                        <Form.Label className="x-small fw-bold">End Date</Form.Label>
                        <Form.Control 
                          type="date" 
                          size="sm"
                          value={availabilityFilter.endDate}
                          onChange={e => setAvailabilityFilter({...availabilityFilter, endDate: e.target.value})}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={2}>
                      <Form.Group>
                        <Form.Label className="x-small fw-bold">End Time</Form.Label>
                        <Form.Control 
                          type="time" 
                          size="sm"
                          value={availabilityFilter.endTime}
                          onChange={e => setAvailabilityFilter({...availabilityFilter, endTime: e.target.value})}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={2}>
                      <div className="d-flex gap-2">
                        <Button variant="primary" size="sm" className="w-100" onClick={fetchData}>
                          Check
                        </Button>
                        <Button variant="outline-secondary" size="sm" onClick={() => {
                          setAvailabilityFilter({startDate: '', startTime: '', endDate: '', endTime: ''});
                          fetchData();
                        }}>
                          Clear
                        </Button>
                      </div>
                    </Col>
                  </Row>
                </div>
              </Card.Body>
            </Card>

            <h5 className="mb-3 fw-bold d-flex align-items-center">
              <Filter size={18} className="me-2 text-primary" />
              Resources ({filteredResources.length})
            </h5>
            
            <Row className="g-4">
              {filteredResources.length === 0 ? (
                <Col xs={12}>
                  <div className="text-center py-5 bg-white rounded shadow-sm border">
                    <AlertCircle size={48} className="text-muted mb-3 opacity-25" />
                    <h5 className="fw-bold">No Resources Found</h5>
                    <p className="text-muted mb-4">No resources match your filters or the database is empty.</p>
                    <div className="d-flex justify-content-center gap-2">
                      <Button variant="primary" size="sm" onClick={() => {
                        setSelectedResource(null);
                        setBookingData({
                          startDate: availabilityFilter.startDate,
                          startTime: availabilityFilter.startTime,
                          endDate: availabilityFilter.endDate,
                          endTime: availabilityFilter.endTime,
                          purpose: '',
                          patientId: '',
                          priority: 'Routine',
                          department: '',
                          unitNumber: 1
                        });
                        setShowBookingModal(true);
                      }}>
                        <Plus size={14} className="me-1" /> New Request
                      </Button>
                      <Button variant="outline-primary" size="sm" onClick={async () => {
                        try {
                          const response = await fetch('/api/seed', {
                            method: 'POST',
                            headers: { Authorization: `Bearer ${token}` }
                          });
                          if (response.ok) fetchData();
                        } catch (err) { console.error(err); }
                      }}>
                        Seed Initial Resources
                      </Button>
                    </div>
                  </div>
                </Col>
              ) : (
                filteredResources.map(res => (
                  <Col md={6} xl={4} key={res._id}>
                    <Card className={`h-100 border-0 shadow-sm transition-hover ${res.status !== 'available' ? 'opacity-75' : ''}`}>
                      <Card.Body className="d-flex flex-column">
                        <div className="d-flex justify-content-between align-items-start mb-3">
                          <div className={`p-2 rounded ${res.status === 'available' ? 'bg-primary-subtle' : 'bg-light'}`}>
                            {getIcon(res.type)}
                          </div>
                          <Badge bg={res.isBusy ? 'danger' : res.status === 'available' ? 'success' : res.status === 'maintenance' ? 'warning' : 'danger'} pill>
                            {res.isBusy ? 'BUSY' : res.status.toUpperCase()}
                          </Badge>
                        </div>
                        <h6 className="fw-bold mb-1">{res.name}</h6>
                        <div className="d-flex gap-2 mb-2">
                          <Badge bg="light" text="dark" className="border small">
                            {res.totalQuantity || 1} Units
                          </Badge>
                          {res.maintenanceUnits && res.maintenanceUnits.length > 0 && (
                            <Badge bg="warning-subtle" text="warning" className="border border-warning-subtle small">
                              {res.maintenanceUnits.length} in Maintenance
                            </Badge>
                          )}
                        </div>
                        <p className="text-muted small mb-3 flex-grow-1">{res.description}</p>
                        
                        <div className="mt-auto pt-3 border-top d-flex justify-content-between align-items-center">
                          <div>
                            {res.isCritical ? (
                              <Badge bg="danger-subtle" text="danger" className="border border-danger-subtle">Critical</Badge>
                            ) : (
                              <Badge bg="info-subtle" text="info" className="border border-info-subtle">Standard</Badge>
                            )}
                          </div>
                          <Button 
                            variant={res.status === 'available' && !res.isBusy ? "primary" : "outline-secondary"} 
                            size="sm"
                            disabled={res.status !== 'available' || res.isBusy}
                            className="px-3"
                            onClick={() => {
                              setSelectedResource(res);
                              setBookingData({
                                ...bookingData,
                                startDate: availabilityFilter.startDate,
                                startTime: availabilityFilter.startTime,
                                endDate: availabilityFilter.endDate,
                                endTime: availabilityFilter.endTime
                              });
                              setShowBookingModal(true);
                            }}
                          >
                            {res.isBusy ? 'Busy' : res.status === 'available' ? 'Book Slot' : 'Unavailable'}
                          </Button>
                        </div>
                      </Card.Body>
                    </Card>
                  </Col>
                ))
              )}
            </Row>
          </Col>

          <Col lg={4}>
            <Card className="border-0 shadow-sm sticky-top" style={{ top: '100px' }}>
              <Card.Header className="bg-white fw-bold border-0 pt-3 d-flex justify-content-between align-items-center">
                <span>My Recent Bookings</span>
                <Badge bg="primary" pill>{myBookings.length}</Badge>
              </Card.Header>
              <Card.Body className="p-0">
                <ListGroup variant="flush">
                  {myBookings.length === 0 ? (
                    <div className="p-5 text-center text-muted">
                      <Calendar size={32} className="mb-2 opacity-25" />
                      <p className="small">No bookings found.</p>
                    </div>
                  ) : (
                    myBookings.slice(0, 10).map(booking => (
                      <ListGroup.Item key={booking._id} className="py-3 border-0 border-bottom">
                        <div className="d-flex justify-content-between align-items-start mb-2">
                          <h6 className="mb-0 fw-bold small">{booking.resource?.name || 'Deleted'}</h6>
                          <div className="d-flex flex-column align-items-end">
                            {getStatusBadge(booking.status)}
                            <Badge bg="secondary-subtle" text="secondary" className="mt-1 x-small rounded-pill">Unit {booking.unitNumber || 1}</Badge>
                          </div>
                        </div>
                        <div className="x-small text-muted mb-1 d-flex align-items-center">
                          <Clock size={12} className="me-1" />
                          {booking.startDate} {booking.startTime}
                        </div>
                        <div className="x-small text-muted d-flex align-items-center">
                          <Activity size={12} className="me-1" />
                          {booking.purpose}
                        </div>
                      </ListGroup.Item>
                    ))
                  )}
                </ListGroup>
                {myBookings.length > 10 && (
                  <div className="p-2 text-center border-top">
                    <Button variant="link" size="sm" className="text-decoration-none">View All Bookings</Button>
                  </div>
                )}
              </Card.Body>
            </Card>
          </Col>
        </Row>
      ) : (
        <Row className="g-4">
          <Col md={3}>
            <Card className="border-0 shadow-sm text-center py-4 bg-primary text-white h-100">
              <Card.Body>
                <h6 className="small text-uppercase fw-bold opacity-75">Total Requests</h6>
                <h2 className="fw-bold mb-0">{personalStats.total}</h2>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="border-0 shadow-sm text-center py-4 bg-success text-white h-100">
              <Card.Body>
                <h6 className="small text-uppercase fw-bold opacity-75">Approved</h6>
                <h2 className="fw-bold mb-0">{personalStats.approved}</h2>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="border-0 shadow-sm text-center py-4 bg-warning text-dark h-100">
              <Card.Body>
                <h6 className="small text-uppercase fw-bold opacity-75">Pending</h6>
                <h2 className="fw-bold mb-0">{personalStats.pending}</h2>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="border-0 shadow-sm text-center py-4 bg-danger text-white h-100">
              <Card.Body>
                <h6 className="small text-uppercase fw-bold opacity-75">Rejected</h6>
                <h2 className="fw-bold mb-0">{personalStats.rejected}</h2>
              </Card.Body>
            </Card>
          </Col>
          
          <Col lg={6}>
            <Card className="border-0 shadow-sm h-100">
              <Card.Header className="bg-white fw-bold border-0 pt-3">Request Distribution by Type</Card.Header>
              <Card.Body>
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={personalStats.typeData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {personalStats.typeData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={['#0d6efd', '#198754', '#ffc107', '#dc3545'][index % 4]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </Card.Body>
            </Card>
          </Col>
          
          <Col lg={6}>
            <Card className="border-0 shadow-sm h-100">
              <Card.Header className="bg-white fw-bold border-0 pt-3">Efficiency & Comfort Insights</Card.Header>
              <Card.Body>
                <div className="p-3 bg-light rounded mb-3 border-start border-primary border-4">
                  <h6 className="fw-bold mb-2 small text-uppercase text-muted">Energy Efficiency Tip</h6>
                  <p className="small mb-0">Booking resources during off-peak hours (8 PM - 6 AM) helps improve hospital energy efficiency and ensures better indoor comfort for patients by reducing daytime equipment heat load.</p>
                </div>
                <div className="d-flex align-items-center p-3 border rounded mb-3">
                  <Activity className="text-primary me-3" />
                  <div>
                    <div className="fw-bold small">Utilization Rate</div>
                    <div className="text-muted small">You have utilized {personalStats.approved} resources this month.</div>
                  </div>
                </div>
                <div className="d-flex align-items-center p-3 border rounded">
                  <Clock className="text-info me-3" />
                  <div>
                    <div className="fw-bold small">Optimization Potential</div>
                    <div className="text-muted small">Using "Routine" priority allows the system to group bookings for better energy management.</div>
                  </div>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}

      <Modal show={showBookingModal} onHide={() => {
        setShowBookingModal(false);
        setOptimization(null);
        setError(null);
      }} size="lg" centered>
        <Modal.Header closeButton className="border-0">
          <Modal.Title className="fw-bold">{selectedResource ? `Book ${selectedResource.name}` : 'New Resource Request'}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleBookingSubmit}>
          <Modal.Body className="pt-0">
            {error && <Alert variant="danger" className="border-0 shadow-sm">{error}</Alert>}
            
            {!selectedResource && (
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">Select Resource</Form.Label>
                <Form.Select 
                  required
                  onChange={e => {
                    const res = resources.find(r => r._id === e.target.value);
                    setSelectedResource(res);
                  }}
                >
                  <option value="">Choose a resource...</option>
                  {resources.filter(r => r.status === 'available').map(res => (
                    <option key={res._id} value={res._id}>{res.name} ({res.type})</option>
                  ))}
                </Form.Select>
              </Form.Group>
            )}
            
            {optimization && (
              <Alert variant="warning" className="border-0 shadow-sm mb-4">
                <div className="d-flex align-items-start">
                  <AlertCircle className="me-3 mt-1 text-warning" size={24} />
                  <div>
                    <h6 className="fw-bold">Schedule Conflict Detected</h6>
                    <p className="mb-3 small">{optimization.message}</p>
                  </div>
                </div>
              </Alert>
            )}

            <Row className="g-3">
              <Col md={3}>
                <Form.Group>
                  <Form.Label className="small fw-bold">Start Date</Form.Label>
                  <Form.Control 
                    type="date" 
                    required 
                    value={bookingData.startDate}
                    onChange={e => setBookingData({...bookingData, startDate: e.target.value})}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group>
                  <Form.Label className="small fw-bold">Start Time</Form.Label>
                  <Form.Control 
                    type="time" 
                    required 
                    value={bookingData.startTime}
                    onChange={e => setBookingData({...bookingData, startTime: e.target.value})}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group>
                  <Form.Label className="small fw-bold">End Date</Form.Label>
                  <Form.Control 
                    type="date" 
                    required 
                    value={bookingData.endDate}
                    onChange={e => setBookingData({...bookingData, endDate: e.target.value})}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group>
                  <Form.Label className="small fw-bold">End Time</Form.Label>
                  <Form.Control 
                    type="time" 
                    required 
                    value={bookingData.endTime}
                    onChange={e => setBookingData({...bookingData, endTime: e.target.value})}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label className="small fw-bold">Patient ID / Name</Form.Label>
                  <Form.Control 
                    type="text" 
                    placeholder="e.g. PAT-12345"
                    value={bookingData.patientId}
                    onChange={e => setBookingData({...bookingData, patientId: e.target.value})}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label className="small fw-bold">Priority Level</Form.Label>
                  <Form.Select 
                    value={bookingData.priority}
                    onChange={e => setBookingData({...bookingData, priority: e.target.value})}
                  >
                    <option value="Routine">Routine (Energy Efficient)</option>
                    <option value="Urgent">Urgent</option>
                    <option value="Emergency">Emergency (Immediate)</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label className="small fw-bold">Department</Form.Label>
                  <Form.Control 
                    type="text" 
                    placeholder="e.g. Cardiology, Neurology"
                    required
                    value={bookingData.department}
                    onChange={e => setBookingData({...bookingData, department: e.target.value})}
                  />
                </Form.Group>
              </Col>
              {selectedResource && selectedResource.totalQuantity > 1 && (
                <Col md={6}>
                  <Form.Group>
                    <Form.Label className="small fw-bold">Select Unit Number</Form.Label>
                    <Form.Select 
                      value={bookingData.unitNumber}
                      onChange={e => setBookingData({...bookingData, unitNumber: parseInt(e.target.value)})}
                    >
                      {[...Array(selectedResource.totalQuantity)].map((_, i) => {
                        const unitNum = i + 1;
                        const isMaintenance = selectedResource.maintenanceUnits?.includes(unitNum);
                        return (
                          <option key={unitNum} value={unitNum} disabled={isMaintenance}>
                            Unit {unitNum} {isMaintenance ? '(Maintenance)' : ''}
                          </option>
                        );
                      })}
                    </Form.Select>
                  </Form.Group>
                </Col>
              )}
              <Col xs={12}>
                <Form.Group>
                  <Form.Label className="small fw-bold">Purpose of Booking</Form.Label>
                  <Form.Control 
                    as="textarea" 
                    rows={3} 
                    placeholder="e.g. Emergency Cardiac Surgery, Patient MRI Scan"
                    required
                    value={bookingData.purpose}
                    onChange={e => setBookingData({...bookingData, purpose: e.target.value})}
                  />
                </Form.Group>
              </Col>
            </Row>
            
            {optimization && (
              <Alert variant="warning" className="mt-3 border-warning shadow-sm">
                <div className="d-flex align-items-start">
                  <Timer size={20} className="me-3 mt-1" />
                  <div>
                    <div className="fw-bold mb-1">Time Slot Conflict</div>
                    <p className="small mb-2">{optimization.message}</p>
                    <div className="p-2 bg-white rounded border mb-3">
                      <div className="small fw-bold text-primary">Suggested Nearest Slot:</div>
                      <div className="small">
                        {optimization.suggestedSlot.startDate} {optimization.suggestedSlot.startTime} to {optimization.suggestedSlot.endDate} {optimization.suggestedSlot.endTime}
                      </div>
                    </div>
                    <Button 
                      variant="warning" 
                      size="sm" 
                      className="fw-bold"
                      onClick={() => {
                        setBookingData({
                          ...bookingData,
                          ...optimization.suggestedSlot
                        });
                        setOptimization(null);
                      }}
                    >
                      Accept Suggested Slot
                    </Button>
                  </div>
                </div>
              </Alert>
            )}

            {selectedResource?.isCritical && (
              <div className="mt-4 p-3 bg-danger-subtle rounded border border-danger-subtle d-flex align-items-center">
                <AlertCircle size={20} className="text-danger me-3" />
                <div className="small text-danger fw-bold">
                  Critical Resource Alert: This booking requires mandatory Admin approval before it is finalized.
                </div>
              </div>
            )}
            
            {!selectedResource?.isCritical && (
              <div className="mt-4 p-3 bg-success-subtle rounded border border-success-subtle d-flex align-items-center">
                <CheckCircle2 size={20} className="text-success me-3" />
                <div className="small text-success fw-bold">
                  Standard Resource: This booking will be automatically approved if no conflicts exist.
                </div>
              </div>
            )}
          </Modal.Body>
          <Modal.Footer className="border-0 pb-4">
            <Button variant="light" className="px-4" onClick={() => setShowBookingModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit" className="px-5 fw-bold">Confirm Booking</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default StaffDashboard;
