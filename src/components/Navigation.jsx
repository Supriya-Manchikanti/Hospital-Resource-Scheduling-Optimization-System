import React from 'react';
import { Navbar, Nav, Container, Button, Badge } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Activity, LogOut, User } from 'lucide-react';

const Navigation = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <Navbar bg="white" expand="lg" className="sticky-top">
      <Container>
        <Navbar.Brand as={Link} to="/" className="d-flex align-items-center fw-bold text-primary">
          <Activity className="me-2" />
          MedSync
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="basic-navbar-nav" />
        <Navbar.Collapse id="basic-navbar-nav">
          <Nav className="me-auto">
            {user && (
              <Nav.Link as={Link} to="/" className="fw-medium">
                {user.role === 'admin' ? 'Admin Panel' : 'Staff Portal'}
              </Nav.Link>
            )}
          </Nav>
          <Nav className="align-items-center">
            {user ? (
              <>
                <div className="d-flex align-items-center me-3">
                  <div className="bg-light p-2 rounded-circle me-2 d-flex align-items-center justify-content-center" style={{ width: 35, height: 35 }}>
                    <User size={18} className="text-primary" />
                  </div>
                  <div className="d-flex flex-column">
                    <span className="fw-bold small leading-none">{user.name}</span>
                    <Badge bg="primary" className="x-small" style={{ fontSize: '0.65rem' }}>{user.role.toUpperCase()}</Badge>
                  </div>
                </div>
                <Button variant="link" className="text-danger p-0 ms-2" onClick={handleLogout} title="Logout">
                  <LogOut size={20} />
                </Button>
              </>
            ) : (
              <>
                <Nav.Link as={Link} to="/login">Login</Nav.Link>
                <Nav.Link as={Link} to="/register">Register</Nav.Link>
              </>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
};

export default Navigation;
