import React, { useState, useEffect } from 'react';
import './App.css';
import type { SavedItinerary } from './types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

const POPULAR_DESTINATIONS = ['Paris', 'Tokyo', 'Rome', 'New York', 'London', 'Bali', 'Sydney', 'Cairo', 'Mumbai', 'Swiss Alps', 'Phuket', 'Dubai', 'Maldives', 'Vancouver', 'Seoul', 'Rio de Janeiro', 'Cape Town'];

const INTERESTS_OPTIONS = [
  'Hill Stations', 'Beaches', 'Museums', 'Adventure', 
  'Nature', 'Wildlife', 'Historical Places', 'Food', 
  'Shopping', 'Nightlife', 'Religious Places', 'Water Sports'
];

const VIBES_OPTIONS = [
  'Relaxing', 'Adventure', 'Family', 'Solo', 'Friends', 
  'Luxury', 'Budget', 'Cultural', 'Nature Escape', 'Party', 
  'Photography', 'Road Trip', 'Wellness', 'Eco-Friendly'
];

const BUDGET_OPTIONS = [
  { value: 'Budget', label: 'Budget', price: '$' },
  { value: 'Moderate', label: 'Moderate', price: '$$' },
  { value: 'Luxury', label: 'Luxury', price: '$$$' }
];

const TRANSPORT_OPTIONS = [
  { value: 'Flight', label: 'Flight', icon: '✈️' },
  { value: 'Train', label: 'Train', icon: '🚆' },
  { value: 'Bus', label: 'Bus', icon: '🚌' },
  { value: 'Car', label: 'Car/Roadtrip', icon: '🚗' }
];

export default function App() {
  // Navigation & Active States
  const [currentView, setCurrentView] = useState<'create' | 'history' | 'details'>('create');
  const [savedTrips, setSavedTrips] = useState<SavedItinerary[]>([]);
  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  
  // Loading State
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingStatus, setLoadingStatus] = useState<string>('');
  
  // Form Wizard Inputs
  const [fromLocation, setFromLocation] = useState<string>('');
  const [destination, setDestination] = useState<string>('');
  const [travelDate, setTravelDate] = useState<string>('');
  const [duration, setDuration] = useState<number>(3);
  const [budget, setBudget] = useState<'Budget' | 'Moderate' | 'Luxury'>('Moderate');
  const [interests, setInterests] = useState<string[]>([]);
  const [vibes, setVibes] = useState<string[]>([]);
  const [transportation, setTransportation] = useState<'Flight' | 'Train' | 'Bus' | 'Car'>('Flight');
  const [travelers, setTravelers] = useState<number>(1);
  
  // Booking History Search/Filter/Sort
  const [searchText, setSearchText] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Upcoming' | 'Completed' | 'Cancelled'>('All');
  const [sortOption, setSortOption] = useState<'date-newest' | 'date-oldest' | 'dest-az'>('date-newest');
  const [expandedTripId, setExpandedTripId] = useState<string | null>(null);

  // UI state
  const [activeDay, setActiveDay] = useState<number>(1);
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);
  const [apiKeyInput, setApiKeyInput] = useState<string>('');
  const [showApiKeyModal, setShowApiKeyModal] = useState<boolean>(false);

  // Load Saved Trips and check API key status on mount
  useEffect(() => {
    fetchTrips();
    checkApiKeyStatus();
  }, []);

  const fetchTrips = async () => {
    try {
      const res = await fetch(`${API_BASE}/itineraries`);
      if (res.ok) {
        const data = await res.json();
        setSavedTrips(data);
        if (data.length > 0) {
          setActiveTripId(data[0].id);
          setCurrentView('history'); // Default view is booking history if data exists
        }
      }
    } catch (err) {
      console.error('Error fetching trips:', err);
    }
  };

  const checkApiKeyStatus = async () => {
    try {
      const res = await fetch(`${API_BASE}/settings/api-key`);
      if (res.ok) {
        const data = await res.json();
        setHasApiKey(data.hasKey);
      }
    } catch (err) {
      console.error('Error checking API key status:', err);
    }
  };

  const handleInterestToggle = (interest: string) => {
    setInterests(prev => 
      prev.includes(interest) 
        ? prev.filter(i => i !== interest) 
        : [...prev, interest]
    );
  };

  const handleVibeToggle = (vibe: string) => {
    setVibes(prev => 
      prev.includes(vibe) 
        ? prev.filter(v => v !== vibe) 
        : [...prev, vibe]
    );
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim() || !fromLocation.trim() || !travelDate || interests.length === 0 || vibes.length === 0) return;

    setLoading(true);
    setLoadingStatus('Booking coordinates and flights...');
    
    const statusMessages = [
      'Booking coordinates and transit routes...',
      'Matching itinerary to your unique interests & vibes...',
      'Scaling budget for accommodation and meals...',
      'Gathering local weather charts & transportation routes...',
      'Finalizing your personalized travel guide...'
    ];
    let step = 0;
    const interval = setInterval(() => {
      if (step < statusMessages.length - 1) {
        step++;
        setLoadingStatus(statusMessages[step]);
      }
    }, 1200);

    try {
      const res = await fetch(`${API_BASE}/itineraries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromLocation,
          destination,
          travelDate,
          duration,
          budget,
          interests,
          vibes,
          transportation,
          travelers
        })
      });

      clearInterval(interval);

      if (res.ok) {
        const newTrip = await res.json();
        setSavedTrips(prev => [newTrip, ...prev]);
        setActiveTripId(newTrip.id);
        setCurrentView('details');
        setActiveDay(1);
        
        // Reset form
        setDestination('');
        setFromLocation('');
        setTravelDate('');
        setDuration(3);
        setBudget('Moderate');
        setInterests([]);
        setVibes([]);
        setTransportation('Flight');
        setTravelers(1);
      } else {
        alert('Failed to generate itinerary. Please try again.');
      }
    } catch (err) {
      clearInterval(interval);
      console.error('Error creating trip:', err);
      alert('Error connecting to backend server.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to cancel this travel booking?')) return;

    try {
      const res = await fetch(`${API_BASE}/itineraries/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Cancelled' })
      });
      if (res.ok) {
        setSavedTrips(prev => prev.map(t => t.id === id ? { ...t, status: 'Cancelled' } : t));
      }
    } catch (err) {
      console.error('Error updating booking status:', err);
    }
  };

  const handleDeleteTrip = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to permanently delete this booking record?')) return;

    try {
      const res = await fetch(`${API_BASE}/itineraries/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setSavedTrips(prev => prev.filter(trip => trip.id !== id));
        if (activeTripId === id) {
          setActiveTripId(null);
          setCurrentView('history');
        }
      }
    } catch (err) {
      console.error('Error deleting trip:', err);
    }
  };

  const handleSaveApiKey = async () => {
    try {
      const res = await fetch(`${API_BASE}/settings/api-key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKeyInput })
      });
      if (res.ok) {
        setHasApiKey(!!apiKeyInput);
        setShowApiKeyModal(false);
        setApiKeyInput('');
      }
    } catch (err) {
      console.error('Error saving API Key:', err);
    }
  };

  const getComputedStatus = (trip: SavedItinerary): 'Upcoming' | 'Completed' | 'Cancelled' => {
    if (trip.status === 'Cancelled') return 'Cancelled';
    
    const travelDateTime = new Date(trip.travelDate).getTime();
    const currentDateTime = new Date().getTime();
    const endDateTime = travelDateTime + (trip.duration * 24 * 60 * 60 * 1000);
    
    if (currentDateTime > endDateTime) {
      return 'Completed';
    }
    return 'Upcoming';
  };

  const getAirportCode = (city: string): string => {
    const c = city.trim().toUpperCase();
    if (c.includes('PARIS')) return 'CDG';
    if (c.includes('TOKYO')) return 'HND';
    if (c.includes('ROME')) return 'FCO';
    if (c.includes('NEW YORK')) return 'JFK';
    if (c.includes('LONDON')) return 'LHR';
    if (c.includes('BALI')) return 'DPS';
    if (c.includes('SYDNEY')) return 'SYD';
    if (c.includes('CAIRO')) return 'CAI';
    if (c.includes('MUMBAI')) return 'BOM';
    if (c.includes('DELHI')) return 'DEL';
    if (c.includes('SWITZERLAND') || c.includes('SWISS')) return 'ZRH';
    if (c.includes('PHUKET')) return 'HKT';
    if (c.includes('DUBAI')) return 'DXB';
    if (c.includes('MALDIVES')) return 'MLE';
    if (c.includes('VANCOUVER')) return 'YVR';
    if (c.includes('SEOUL')) return 'ICN';
    if (c.includes('RIO')) return 'GIG';
    if (c.includes('CAPE TOWN')) return 'CPT';
    return c.replace(/[^A-Z]/g, '').substring(0, 3) || 'TRV';
  };

  // Filter & Sort Booking History
  const filteredTrips = savedTrips
    .filter(trip => {
      const matchesSearch = 
        trip.destination.toLowerCase().includes(searchText.toLowerCase()) || 
        trip.fromLocation.toLowerCase().includes(searchText.toLowerCase());
      
      const computedStatus = getComputedStatus(trip);
      const matchesStatus = statusFilter === 'All' || computedStatus === statusFilter;
      
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      if (sortOption === 'date-newest') {
        return new Date(b.travelDate).getTime() - new Date(a.travelDate).getTime();
      }
      if (sortOption === 'date-oldest') {
        return new Date(a.travelDate).getTime() - new Date(b.travelDate).getTime();
      }
      if (sortOption === 'dest-az') {
        return a.destination.localeCompare(b.destination);
      }
      return 0;
    });

  const activeTrip = savedTrips.find(t => t.id === activeTripId);

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="logo-container">
          <div className="logo-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="2" y1="12" x2="22" y2="12"></line>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
            </svg>
          </div>
          <span className="logo-text">AeroPlan AI</span>
        </div>

        {/* Sidebar Nav Buttons */}
        <div className="sidebar-nav">
          <button 
            className={`nav-item-btn ${currentView === 'create' ? 'active' : ''}`}
            onClick={() => setCurrentView('create')}
          >
            <span className="nav-btn-icon">➕</span>
            <span>Plan New Journey</span>
          </button>
          
          <button 
            className={`nav-item-btn ${currentView === 'history' ? 'active' : ''}`}
            onClick={() => setCurrentView('history')}
          >
            <span className="nav-btn-icon">📋</span>
            <span>Booking History</span>
          </button>
        </div>

        {/* Selected Trip Quick Link if in detail view */}
        {currentView === 'details' && activeTrip && (
          <div className="active-details-link">
            <span className="active-link-title">Active Itinerary</span>
            <div className="active-link-card" onClick={() => setCurrentView('details')}>
              <span className="active-link-dest">{activeTrip.destination}</span>
              <span className="active-link-dates">{activeTrip.travelDate}</span>
            </div>
          </div>
        )}

        <div className="sidebar-footer">
          <button className="api-key-btn" onClick={() => setShowApiKeyModal(true)}>
            <div className={`api-key-indicator ${hasApiKey ? 'active' : ''}`}></div>
            <span>{hasApiKey ? 'Gemini Active' : 'Configure Gemini'}</span>
          </button>
        </div>
      </aside>

      {/* Main Panel Content */}
      <main className="main-content">
        {loading ? (
          <div className="loading-screen">
            <div className="spinner"></div>
            <div className="loading-text">{loadingStatus}</div>
            <div className="loading-subtext">Mapping out routes, hotels, local eats, and unique highlights...</div>
          </div>
        ) : currentView === 'create' ? (
          <form className="form-container" onSubmit={handleCreateTrip}>
            <div className="form-header">
              <h1 className="form-title">Design Your Journey</h1>
              <p className="form-desc">Provide your preferences and let our AI engine orchestrate the perfect itinerary.</p>
            </div>

            <div className="form-grid">
              {/* Departure Point */}
              <div className="form-group">
                <label className="form-label">Leaving From</label>
                <input 
                  type="text" 
                  className="form-input"
                  placeholder="City or Airport (e.g. Mumbai, New York)..."
                  value={fromLocation}
                  onChange={(e) => setFromLocation(e.target.value)}
                  required
                />
              </div>

              {/* Destination Point */}
              <div className="form-group">
                <label className="form-label">Destination</label>
                <input 
                  type="text" 
                  className="form-input"
                  placeholder="Enter city or country (e.g. Kyoto, Switzerland)..."
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  required
                />
                <div className="popular-dest-chips">
                  {POPULAR_DESTINATIONS.slice(0, 8).map(d => (
                    <span 
                      key={d} 
                      className="popular-chip"
                      onClick={() => setDestination(d)}
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>

              {/* Travel Date */}
              <div className="form-group">
                <label className="form-label">Travel Date</label>
                <input 
                  type="date" 
                  className="form-input"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  required
                />
              </div>

              {/* Travelers */}
              <div className="form-group">
                <label className="form-label">Travelers</label>
                <div className="travelers-counter">
                  <button 
                    type="button" 
                    className="counter-btn"
                    disabled={travelers <= 1}
                    onClick={() => setTravelers(prev => prev - 1)}
                  >
                    -
                  </button>
                  <span className="counter-val">{travelers} {travelers === 1 ? 'Traveler' : 'Travelers'}</span>
                  <button 
                    type="button" 
                    className="counter-btn"
                    disabled={travelers >= 10}
                    onClick={() => setTravelers(prev => prev + 1)}
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Duration */}
              <div className="form-group">
                <label className="form-label">Duration (Days)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <input 
                    type="range" 
                    min="1" 
                    max="10" 
                    value={duration} 
                    onChange={(e) => setDuration(parseInt(e.target.value))}
                    style={{ flex: 1, accentColor: 'var(--primary)', height: '6px', borderRadius: '4px' }}
                  />
                  <span style={{ fontSize: '18px', fontWeight: '700', minWidth: '60px', textAlign: 'right' }}>
                    {duration} {duration === 1 ? 'Day' : 'Days'}
                  </span>
                </div>
              </div>

              {/* Budget */}
              <div className="form-group">
                <label className="form-label">Budget Tier</label>
                <div className="budget-options">
                  {BUDGET_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`option-btn ${budget === opt.value ? 'active' : ''}`}
                      onClick={() => setBudget(opt.value as any)}
                    >
                      <span>{opt.label}</span>
                      <span className="option-price">{opt.price}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Transportation */}
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Transit Preference</label>
                <div className="transport-options">
                  {TRANSPORT_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`option-btn ${transportation === opt.value ? 'active' : ''}`}
                      onClick={() => setTransportation(opt.value as any)}
                    >
                      <span>{opt.icon}</span>
                      <span style={{ marginTop: '2px' }}>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Interests Multi-Select */}
            <div className="form-group">
              <label className="form-label">Interests & Activities</label>
              <div className="interests-grid">
                {INTERESTS_OPTIONS.map(opt => {
                  const isActive = interests.includes(opt);
                  return (
                    <div
                      key={opt}
                      className={`interest-chip ${isActive ? 'active' : ''}`}
                      onClick={() => handleInterestToggle(opt)}
                    >
                      <span>{isActive ? '✓' : '+'}</span>
                      <span>{opt}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Vibes Multi-Select */}
            <div className="form-group">
              <label className="form-label">Vibe & Style</label>
              <div className="interests-grid">
                {VIBES_OPTIONS.map(opt => {
                  const isActive = vibes.includes(opt);
                  return (
                    <div
                      key={opt}
                      className={`interest-chip ${isActive ? 'active' : ''}`}
                      style={{ borderColor: isActive ? 'var(--accent)' : 'var(--border-color)' }}
                      onClick={() => handleVibeToggle(opt)}
                    >
                      <span>{isActive ? '✓' : '+'}</span>
                      <span>{opt}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <button 
              type="submit" 
              className="submit-btn"
              disabled={!destination.trim() || !fromLocation.trim() || !travelDate || interests.length === 0 || vibes.length === 0}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="5 3 19 12 5 21 5 3"></polygon>
              </svg>
              Orchestrate & Book Trip
            </button>
          </form>
        ) : currentView === 'history' ? (
          <div className="booking-history-container">
            <div className="history-header">
              <h1 className="history-title">Booking History</h1>
              <p className="history-desc">Browse, filter, and track all your scheduled plans and historical journeys.</p>
            </div>

            {/* Controls bar */}
            <div className="control-bar">
              <input 
                type="text" 
                className="search-input" 
                placeholder="Search by destination or departure..." 
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />

              <div className="filter-group">
                <span className="filter-label">Status:</span>
                {(['All', 'Upcoming', 'Completed', 'Cancelled'] as const).map(status => (
                  <button
                    key={status}
                    className={`filter-btn ${statusFilter === status ? 'active' : ''}`}
                    onClick={() => setStatusFilter(status)}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <div className="sort-group">
                <span className="filter-label">Sort:</span>
                <select 
                  className="sort-select"
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value as any)}
                >
                  <option value="date-newest">Date (Newest first)</option>
                  <option value="date-oldest">Date (Oldest first)</option>
                  <option value="dest-az">Destination (A-Z)</option>
                </select>
              </div>
            </div>

            {/* Bookings Table / Grid List */}
            {filteredTrips.length === 0 ? (
              <div className="empty-state" style={{ marginTop: '20px' }}>
                <div className="empty-state-icon">📋</div>
                <h2 className="empty-state-title">No Bookings Found</h2>
                <p className="empty-state-desc">Try widening your search text or changing your filter criteria.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="booking-table">
                  <thead>
                    <tr>
                      <th>Route</th>
                      <th>Travel Date</th>
                      <th>Details</th>
                      <th>Transit</th>
                      <th>Status</th>
                      <th>Total Cost</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTrips.map(trip => {
                      const computedStatus = getComputedStatus(trip);
                      return (
                        <React.Fragment key={trip.id}>
                          <tr className="booking-row">
                            <td>
                              <div className="route-cell">
                                <span className="from-loc">{trip.fromLocation}</span>
                                <span className="route-arrow">➔</span>
                                <span className="to-loc">{trip.destination}</span>
                              </div>
                              <span className="booking-id-text">Ref: {trip.id}</span>
                            </td>
                            <td>
                              <div className="date-cell">
                                <span className="travel-date-text">{trip.travelDate}</span>
                                <span className="booking-date-text">Booked: {new Date(trip.createdAt).toLocaleDateString()}</span>
                              </div>
                            </td>
                            <td>
                              <div className="meta-cell">
                                <span>👥 {trip.travelers} {trip.travelers === 1 ? 'Traveler' : 'Travelers'}</span>
                                <span>⏱ {trip.duration} Days</span>
                              </div>
                            </td>
                            <td>
                              <span className="transit-badge">
                                {trip.transportation === 'Flight' ? '✈️ Flight' :
                                 trip.transportation === 'Train' ? '🚆 Train' :
                                 trip.transportation === 'Bus' ? '🚌 Bus' : '🚗 Car'}
                              </span>
                            </td>
                            <td>
                              <span className={`status-badge ${computedStatus.toLowerCase()}`}>
                                <span className="status-dot"></span>
                                {computedStatus}
                              </span>
                            </td>
                            <td>
                              <span className="cost-cell-val">
                                {trip.itineraryData.estimatedTotalCost.split(' total')[0]}
                              </span>
                            </td>
                            <td>
                              <div className="actions-cell">
                                <button 
                                  className={`action-btn-ticket ${expandedTripId === trip.id ? 'active' : ''}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedTripId(expandedTripId === trip.id ? null : trip.id);
                                  }}
                                >
                                  🎫 Ticket
                                </button>

                                <button 
                                  className="action-btn-primary"
                                  onClick={() => {
                                    setActiveTripId(trip.id);
                                    setCurrentView('details');
                                    setActiveDay(1);
                                  }}
                                >
                                  View Itinerary
                                </button>
                                
                                {computedStatus === 'Upcoming' && (
                                  <button 
                                    className="action-btn-warn"
                                    onClick={(e) => handleCancelBooking(trip.id, e)}
                                  >
                                    Cancel Booking
                                  </button>
                                )}

                                <button 
                                  className="action-btn-danger"
                                  onClick={(e) => handleDeleteTrip(trip.id, e)}
                                  title="Delete Record"
                                >
                                  🗑
                                </button>
                              </div>
                            </td>
                          </tr>
                          {expandedTripId === trip.id && trip.itineraryData.transportDetails && (
                            <tr className="expanded-row">
                              <td colSpan={7}>
                                <div className="expanded-ticket-drawer">
                                  <div className="mini-ticket">
                                    <div className="ticket-field">
                                      <span className="ticket-lbl">Carrier / No</span>
                                      <span className="ticket-val">
                                        {trip.transportation === 'Flight' ? '✈️ ' :
                                         trip.transportation === 'Train' ? '🚆 ' :
                                         trip.transportation === 'Bus' ? '🚌 ' : '🚗 '}
                                        {trip.itineraryData.transportDetails.nameNumber}
                                      </span>
                                    </div>
                                    <div className="ticket-field">
                                      <span className="ticket-lbl">Departure</span>
                                      <span className="ticket-val">🛫 {trip.itineraryData.transportDetails.departureTime}</span>
                                      <span className="ticket-subval">{trip.itineraryData.transportDetails.boardingPoint.split(' (')[0]}</span>
                                    </div>
                                    <div className="ticket-field">
                                      <span className="ticket-lbl">Arrival</span>
                                      <span className="ticket-val">🛬 {trip.itineraryData.transportDetails.arrivalTime}</span>
                                      <span className="stub-label" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{trip.itineraryData.transportDetails.dropoffPoint}</span>
                                    </div>
                                    <div className="ticket-field">
                                      <span className="ticket-lbl">Seats / Class</span>
                                      <span className="ticket-val">💺 {trip.itineraryData.transportDetails.seatClass}</span>
                                    </div>
                                    <div className="ticket-field">
                                      <span className="ticket-lbl">Estimated Fare</span>
                                      <span className="ticket-val" style={{ color: 'var(--secondary)', fontWeight: 'bold' }}>{trip.itineraryData.transportDetails.fare}</span>
                                    </div>
                                    <div className="ticket-field">
                                      <span className="ticket-lbl">Status</span>
                                      <span className={`status-badge-inline ${trip.itineraryData.transportDetails.status.toLowerCase().replace(' ', '-')}`}>
                                        {trip.itineraryData.transportDetails.status}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : activeTrip ? (
          <div className="itinerary-container">
            {/* Itinerary Banner */}
            <header className="itinerary-header">
              <div className="header-left">
                <button className="back-btn" onClick={() => setCurrentView('history')}>
                  ← Back to Booking History
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '12px' }}>
                  <h1 className="header-dest">{activeTrip.destination}</h1>
                  <span className={`status-badge ${getComputedStatus(activeTrip).toLowerCase()}`}>
                    <span className="status-dot"></span>
                    {getComputedStatus(activeTrip)}
                  </span>
                </div>
                <p className="header-summary" style={{ marginTop: '8px' }}>
                  Departing from **{activeTrip.fromLocation}** on **{activeTrip.travelDate}**. {activeTrip.itineraryData.tripSummary}
                </p>
                <div className="header-chips">
                  <span className="header-chip">⏱ {activeTrip.duration} Days</span>
                  <span className="header-chip">👥 {activeTrip.travelers} {activeTrip.travelers === 1 ? 'Traveler' : 'Travelers'}</span>
                  <span className="header-chip">💰 {activeTrip.budget} Budget</span>
                  <span className="header-chip">🚗 {activeTrip.transportation}</span>
                  {activeTrip.interests.map(i => (
                    <span key={i} className="header-chip">✨ {i}</span>
                  ))}
                  {activeTrip.vibes && activeTrip.vibes.map(v => (
                    <span key={v} className="header-chip" style={{ borderColor: 'rgba(217, 70, 239, 0.4)', color: '#f472b6' }}>💜 {v}</span>
                  ))}
                </div>
              </div>

              <div className="header-right">
                {activeTrip.itineraryData.weather && (
                  <div className="weather-box">
                    <span className="weather-label">Forecast</span>
                    <div className="weather-temp">{activeTrip.itineraryData.weather.tempRange}</div>
                    <div className="weather-condition">{activeTrip.itineraryData.weather.condition}</div>
                    <div className="weather-tip">{activeTrip.itineraryData.weather.seasonalTip}</div>
                  </div>
                )}
                
                <div className="cost-box">
                  <span className="cost-label">Est. Expenses</span>
                  <div className="cost-amount">{activeTrip.itineraryData.estimatedTotalCost}</div>
                </div>
              </div>
            </header>

            {/* Travel Ticket Boarding Pass Section */}
            {activeTrip.itineraryData.transportDetails && (
              <section className="transit-ticket-section animate-slide-up">
                <h2 className="section-title">
                  <span style={{ marginRight: '8px' }}>🎫</span>
                  Transportation Booking Details
                </h2>
                <div className="boarding-pass">
                  <div className="pass-main">
                    <div className="pass-brand">AEROPLAN AI TICKET</div>
                    
                    <div className="pass-airport-row">
                      <div className="airport-col">
                        <span className="airport-code">{getAirportCode(activeTrip.fromLocation)}</span>
                        <span className="airport-city">{activeTrip.fromLocation}</span>
                      </div>
                      <div className="airport-transit-arrow">
                        <span className="transit-duration">{activeTrip.itineraryData.transportDetails.duration}</span>
                        <span className="transit-vehicle-icon">
                          {activeTrip.transportation === 'Flight' ? '✈️' :
                           activeTrip.transportation === 'Train' ? '🚆' :
                           activeTrip.transportation === 'Bus' ? '🚌' : '🚗'}
                        </span>
                        <div className="transit-line"></div>
                      </div>
                      <div className="airport-col align-right">
                        <span className="airport-code">{getAirportCode(activeTrip.destination)}</span>
                        <span className="airport-city">{activeTrip.destination}</span>
                      </div>
                    </div>

                    <div className="pass-details-grid">
                      <div className="details-col">
                        <span className="detail-label">PASSENGER CLASS</span>
                        <span className="detail-value">{activeTrip.itineraryData.transportDetails.seatClass}</span>
                      </div>
                      <div className="details-col">
                        <span className="detail-label">CARRIER / SERVICE</span>
                        <span className="detail-value">{activeTrip.itineraryData.transportDetails.nameNumber}</span>
                      </div>
                      <div className="details-col">
                        <span className="detail-label">DEPARTURE</span>
                        <span className="detail-value">{activeTrip.itineraryData.transportDetails.departureTime}</span>
                      </div>
                      <div className="details-col">
                        <span className="detail-label">ARRIVAL</span>
                        <span className="detail-value">{activeTrip.itineraryData.transportDetails.arrivalTime}</span>
                      </div>
                      <div className="details-col" style={{ gridColumn: 'span 2' }}>
                        <span className="detail-label">BOARDING STATION / TERMINAL</span>
                        <span className="detail-value">{activeTrip.itineraryData.transportDetails.boardingPoint}</span>
                      </div>
                      <div className="details-col" style={{ gridColumn: 'span 2' }}>
                        <span className="detail-label">DROP-OFF STATION / TERMINAL</span>
                        <span className="detail-value">{activeTrip.itineraryData.transportDetails.dropoffPoint}</span>
                      </div>
                      <div className="details-col">
                        <span className="detail-label">STATUS</span>
                        <span className={`status-badge-inline ${activeTrip.itineraryData.transportDetails.status.toLowerCase().replace(' ', '-')}`}>
                          {activeTrip.itineraryData.transportDetails.status}
                        </span>
                      </div>
                      <div className="details-col">
                        <span className="detail-label">TOTAL FARE</span>
                        <span className="detail-value" style={{ color: 'var(--secondary)', fontWeight: 'bold' }}>{activeTrip.itineraryData.transportDetails.fare}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pass-perforation"></div>

                  <div className="pass-stub">
                    <div className="pass-brand">BOARDING STUB</div>
                    <div className="stub-airport-row">
                      <span className="stub-airport-code">{getAirportCode(activeTrip.fromLocation)}</span>
                      <span className="stub-arrow">➔</span>
                      <span className="stub-airport-code">{getAirportCode(activeTrip.destination)}</span>
                    </div>
                    <div className="stub-details-list">
                      <div className="stub-detail-item">
                        <span className="stub-label">DEPARTURE</span>
                        <span className="stub-value">{activeTrip.itineraryData.transportDetails.departureTime}</span>
                      </div>
                      <div className="stub-detail-item">
                        <span className="stub-label">CARRIER</span>
                        <span className="stub-value">{activeTrip.itineraryData.transportDetails.nameNumber.split(' ').pop()}</span>
                      </div>
                      <div className="stub-detail-item" style={{ gridColumn: 'span 2' }}>
                        <span className="stub-label">SEATS / CLASS</span>
                        <span className="stub-value" style={{ fontSize: '11px' }}>{activeTrip.itineraryData.transportDetails.seatClass.split(' (')[0]}</span>
                      </div>
                    </div>
                    <div className="stub-barcode-wrap">
                      <div className="stub-barcode"></div>
                      <span className="stub-barcode-text">TRIP REF: {activeTrip.id.toUpperCase()}</span>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Travel Journey Timeline */}
            {activeTrip.itineraryData.transportDetails && (
              <section className="journey-timeline-section">
                <h2 className="section-title">
                  <span style={{ marginRight: '8px' }}>⏱</span>
                  Complete Travel Timeline
                </h2>
                <div className="timeline-steps-wrap">
                  {/* Step 1: Boarding */}
                  <div className="timeline-step">
                    <div className="timeline-step-badge departure">DEPART</div>
                    <div className="timeline-step-content">
                      <div className="timeline-step-header">
                        <span className="timeline-step-time">{activeTrip.itineraryData.transportDetails.departureTime}</span>
                        <h4 className="timeline-step-title">Check-in & Boarding</h4>
                      </div>
                      <p className="timeline-step-desc">
                        Arrive at <strong>{activeTrip.itineraryData.transportDetails.boardingPoint}</strong>. 
                        Ensure you have your {activeTrip.transportation === 'Flight' ? 'Passport and Boarding Pass' : 'Transit Ticket'} ready.
                      </p>
                    </div>
                  </div>

                  {/* Step 2: Transit */}
                  <div className="timeline-step">
                    <div className="timeline-step-badge transit">ROUTE</div>
                    <div className="timeline-step-content">
                      <div className="timeline-step-header">
                        <span className="timeline-step-time">Duration: {activeTrip.itineraryData.transportDetails.duration}</span>
                        <h4 className="timeline-step-title">In-Transit Journey ({activeTrip.itineraryData.transportDetails.nameNumber})</h4>
                      </div>
                      <p className="timeline-step-desc">
                        Departing route: <strong>{activeTrip.itineraryData.transportDetails.route}</strong>. 
                        Seating arrangement at <strong>{activeTrip.itineraryData.transportDetails.seatClass}</strong>. 
                        Status: <span style={{ fontWeight: 'bold' }}>{activeTrip.itineraryData.transportDetails.status}</span>.
                      </p>
                    </div>
                  </div>

                  {/* Step 3: Arrivals */}
                  <div className="timeline-step">
                    <div className="timeline-step-badge arrivals">ARRIVE</div>
                    <div className="timeline-step-content">
                      <div className="timeline-step-header">
                        <span className="timeline-step-time">{activeTrip.itineraryData.transportDetails.arrivalTime}</span>
                        <h4 className="timeline-step-title">Arrival & Baggage Claim</h4>
                      </div>
                      <p className="timeline-step-desc">
                        Arrive at <strong>{activeTrip.itineraryData.transportDetails.dropoffPoint}</strong>. 
                        De-board, collect luggage, and head towards taxi ranks or local express terminals.
                      </p>
                    </div>
                  </div>

                  {/* Step 4: Hotel checkin */}
                  {activeTrip.itineraryData.hotels && activeTrip.itineraryData.hotels.length > 0 && (
                    <div className="timeline-step">
                      <div className="timeline-step-badge hotel">CHECKIN</div>
                      <div className="timeline-step-content">
                        <div className="timeline-step-header">
                          <span className="timeline-step-time">02:00 PM</span>
                          <h4 className="timeline-step-title">Hotel Registration ({activeTrip.itineraryData.hotels[0].name})</h4>
                        </div>
                        <p className="timeline-step-desc">
                          Transit to your stay. Present your ID at checkout counters for check-in. 
                          Enjoy matching amenities and prepare for Day 1 evening excursions.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Hotel Recommendations Section */}
            {activeTrip.itineraryData.hotels && activeTrip.itineraryData.hotels.length > 0 && (
              <section className="hotels-section">
                <h2 className="section-title">
                  <span style={{ marginRight: '8px' }}>🏨</span>
                  Recommended Accommodations
                </h2>
                <div className="hotels-grid">
                  {activeTrip.itineraryData.hotels.map((hotel, index) => (
                    <div key={index} className="hotel-card">
                      <div className="hotel-image-container">
                        <img src={hotel.image} alt={hotel.name} className="hotel-image" />
                        <span className="hotel-price-badge">{hotel.costPerNight}</span>
                      </div>
                      <div className="hotel-details">
                        <h3 className="hotel-name">{hotel.name}</h3>
                        <p className="hotel-desc">{hotel.description}</p>
                        <a 
                          href={hotel.mapsUrl} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="maps-btn"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                            <circle cx="12" cy="10" r="3"></circle>
                          </svg>
                          Google Maps
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Itinerary Content split */}
            <div className="itinerary-body">
              {/* Day Tab Selectors */}
              <div className="day-selector">
                {activeTrip.itineraryData.days.map(d => (
                  <button
                    key={d.dayNumber}
                    className={`day-tab ${activeDay === d.dayNumber ? 'active' : ''}`}
                    onClick={() => setActiveDay(d.dayNumber)}
                  >
                    <span className="day-tab-num">Day {d.dayNumber}</span>
                    <span className="day-tab-theme" title={d.theme}>{d.theme}</span>
                  </button>
                ))}
              </div>

              {/* Active Day detailed View */}
              {activeTrip.itineraryData.days.map(d => {
                if (d.dayNumber !== activeDay) return null;
                return (
                  <div key={d.dayNumber} className="day-plan-card">
                    <div className="day-title-section">
                      <h2 className="day-title">Day {d.dayNumber} Schedule</h2>
                      <p className="day-theme-subtitle">{d.theme}</p>
                    </div>

                    <div className="timeline">
                      {d.activities.map((act, index) => (
                        <div key={index} className="timeline-item">
                          <div className="timeline-dot"></div>
                          <div className="timeline-content">
                            <div className="activity-main-layout">
                              {act.image && (
                                <div className="activity-img-wrap">
                                  <img src={act.image} alt={act.title} className="activity-image" />
                                </div>
                              )}
                              <div className="activity-details-wrap">
                                <div className="activity-header">
                                  <div className="activity-time-title">
                                    <span className="activity-time">{act.time}</span>
                                    <h3 className="activity-title-text">{act.title}</h3>
                                  </div>
                                  <div className="activity-meta">
                                    <span>⏱ {act.duration}</span>
                                    <span>•</span>
                                    <span>💵 {act.cost}</span>
                                  </div>
                                </div>
                                <p className="activity-desc">{act.description}</p>
                                <div className="activity-footer">
                                  {act.transit && (
                                    <div className="activity-transit">
                                      <span>🚇</span>
                                      <span>{act.transit}</span>
                                    </div>
                                  )}
                                  {act.mapsUrl && (
                                    <a 
                                      href={act.mapsUrl} 
                                      target="_blank" 
                                      rel="noopener noreferrer" 
                                      className="maps-inline-link"
                                    >
                                      📍 View Location
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {d.meals && (
                      <div className="meals-section">
                        <div className="meal-card">
                          <span className="meal-tag">Suggested Lunch</span>
                          <span className="meal-name">{d.meals.lunch.name}</span>
                          <p className="meal-desc">{d.meals.lunch.description}</p>
                          {d.meals.lunch.mapsUrl && (
                            <a 
                              href={d.meals.lunch.mapsUrl} 
                              target="_blank" 
                              rel="noopener noreferrer" 
                              className="maps-inline-link"
                              style={{ marginTop: '10px', display: 'inline-block' }}
                            >
                              📍 Google Maps
                            </a>
                          )}
                        </div>
                        <div className="meal-card">
                          <span className="meal-tag">Suggested Dinner</span>
                          <span className="meal-name">{d.meals.dinner.name}</span>
                          <p className="meal-desc">{d.meals.dinner.description}</p>
                          {d.meals.dinner.mapsUrl && (
                            <a 
                              href={d.meals.dinner.mapsUrl} 
                              target="_blank" 
                              rel="noopener noreferrer" 
                              className="maps-inline-link"
                              style={{ marginTop: '10px', display: 'inline-block' }}
                            >
                              📍 Google Maps
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Extra travel tips and packing guidelines */}
            <div className="extra-details-container">
              {/* Packing List */}
              <div className="detail-card">
                <h3 className="detail-title">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--secondary)' }}>
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                    <line x1="12" y1="22.08" x2="12" y2="12"></line>
                  </svg>
                  Essential Gear Checklist
                </h3>
                <ul className="detail-list">
                  {activeTrip.itineraryData.packingList.map((item, index) => (
                    <li key={index} className="detail-list-item">{item}</li>
                  ))}
                </ul>
              </div>

              {/* Local Travel Tips */}
              <div className="detail-card tips">
                <h3 className="detail-title">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent)' }}>
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="16" x2="12" y2="12"></line>
                    <line x1="12" y1="8" x2="12.01" y2="8"></line>
                  </svg>
                  Local Intelligence & Tips
                </h3>
                <ul className="detail-list">
                  {activeTrip.itineraryData.travelTips.map((tip, index) => (
                    <li key={index} className="detail-list-item">{tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon">✈</div>
            <h2 className="empty-state-title">No Bookings</h2>
            <p className="empty-state-desc">Get started by booking your first custom travel itinerary plan.</p>
            <button className="new-trip-btn" onClick={() => setCurrentView('create')}>
              Plan Journey
            </button>
          </div>
        )}
      </main>

      {/* API Key Modal */}
      {showApiKeyModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2 className="modal-title">Configure Gemini AI</h2>
            <p className="modal-desc">
              By default, this app generates highly customized, static mockup plans so you can try it immediately. 
              To enable real-time dynamic AI itineraries powered by Google Gemini, enter your Gemini API Key below.
            </p>
            <div className="form-group">
              <label className="form-label">Gemini API Key</label>
              <input 
                type="password" 
                className="form-input" 
                placeholder="Paste AI key here (starts with AIza...)" 
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
              />
            </div>
            <div className="modal-actions">
              {hasApiKey && (
                <button 
                  className="modal-btn cancel" 
                  style={{ marginRight: 'auto', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.2)' }}
                  onClick={async () => {
                    setApiKeyInput('');
                    await handleSaveApiKey();
                  }}
                >
                  Clear Key
                </button>
              )}
              <button className="modal-btn cancel" onClick={() => setShowApiKeyModal(false)}>
                Close
              </button>
              <button className="modal-btn save" onClick={handleSaveApiKey}>
                Save Configuration
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
