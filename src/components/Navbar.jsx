import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { selectUser, logout } from '../store/userSlice';
import { useTheme } from '../context/ThemeContext';
import '../styles/navbar.css';

function Navbar({ user: propUser, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const reduxUser = useSelector(selectUser);
  const dispatch = useDispatch();
  const themeCtx = useTheme();
  const isDark = themeCtx?.isDark;
  const toggleTheme = themeCtx?.toggleTheme;

  const user = propUser !== undefined ? propUser : reduxUser;

  const handleLogout = () => {
    dispatch(logout());
    if (onLogout) onLogout();
    setMenuOpen(false);
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-logo">
          <span className="logo-icon">🚆</span>
          <span>RAIL<span className="logo-accent">MATE</span></span>
        </Link>

        <button className="mobile-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
          {menuOpen ? '✕' : '☰'}
        </button>

        <div className={`navbar-menu ${menuOpen ? 'open' : ''}`}>
          <div className="navbar-links">
            <NavLink to="/" onClick={() => setMenuOpen(false)}>Home</NavLink>
            <NavLink to="/trains" onClick={() => setMenuOpen(false)}>Trains</NavLink>
            <NavLink to="/stations" onClick={() => setMenuOpen(false)}>Station Guide</NavLink>
            <NavLink to="/assistant" onClick={() => setMenuOpen(false)}>Travel Assistant</NavLink>
            <NavLink to="/community" onClick={() => setMenuOpen(false)}>Community</NavLink>
            <NavLink to="/tips" onClick={() => setMenuOpen(false)}>Railway Tips</NavLink>
            {user && (
              <>
                <NavLink to="/my-trips" onClick={() => setMenuOpen(false)}>My Trips</NavLink>
                <NavLink to="/my-bookings" onClick={() => setMenuOpen(false)}>My Bookings</NavLink>
              </>
            )}
          </div>

          <div className="navbar-auth">
            {toggleTheme && (
              <button
                type="button"
                className="theme-toggle-btn"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                <span>{isDark ? '☀️' : '🌙'}</span>
                <span className="theme-toggle-label">{isDark ? 'Light' : 'Dark'}</span>
              </button>
            )}
            {user ? (
              <>
                <Link to="/profile" className="btn btn-outline" style={{ color: 'white', borderColor: 'rgba(255,255,255,0.4)' }} onClick={() => setMenuOpen(false)}>
                  👤 {user.name.split(' ')[0]}
                </Link>
                <button className="btn btn-accent" onClick={handleLogout}>Logout</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline" style={{ color: 'white', borderColor: 'rgba(255,255,255,0.4)' }} onClick={() => setMenuOpen(false)}>
                  Login
                </Link>
                <Link to="/register" className="btn btn-accent" onClick={() => setMenuOpen(false)}>
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
