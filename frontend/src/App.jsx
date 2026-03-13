import { useEffect, useMemo, useState } from 'react';

const API = 'http://localhost:4000/api';

const crowdClass = {
  Low: 'tag-low',
  Medium: 'tag-medium',
  High: 'tag-high'
};

function App() {
  const [hospitals, setHospitals] = useState([]);
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [selectedHospital, setSelectedHospital] = useState('');
  const [reportCrowd, setReportCrowd] = useState('Medium');
  const [reportWait, setReportWait] = useState('20');
  const [compare, setCompare] = useState([]);
  const [emergency, setEmergency] = useState([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [auth, setAuth] = useState({ token: '', user: null });
  const [adminStats, setAdminStats] = useState(null);
  const [status, setStatus] = useState('');

  const cityOptions = useMemo(() => ['Delhi', 'Mumbai', 'Bengaluru'], []);

  async function fetchHospitals() {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (city) params.set('city', city);
    const response = await fetch(`${API}/hospitals?${params}`);
    const data = await response.json();
    setHospitals(data);
    if (!selectedHospital && data[0]) setSelectedHospital(data[0].id);
  }

  async function fetchEmergency() {
    const response = await fetch(`${API}/emergency`);
    setEmergency(await response.json());
  }

  async function fetchCompare(targetCity) {
    if (!targetCity) {
      setCompare([]);
      return;
    }
    const response = await fetch(`${API}/compare?city=${targetCity}`);
    setCompare(await response.json());
  }

  useEffect(() => {
    fetchHospitals();
  }, [search, city]);

  useEffect(() => {
    fetchEmergency();
  }, []);

  useEffect(() => {
    fetchCompare(city || 'Delhi');
  }, [city]);

  async function handleLogin(event) {
    event.preventDefault();
    setStatus('');
    const response = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await response.json();
    if (!response.ok) return setStatus(data.error || 'Login failed');
    setAuth(data);
    setStatus(`Logged in as ${data.user.username} (${data.user.role})`);

    if (data.user.role === 'admin') {
      const adminResponse = await fetch(`${API}/admin/stats`, {
        headers: { Authorization: `Bearer ${data.token}` }
      });
      setAdminStats(await adminResponse.json());
    }
  }

  async function submitReport(event) {
    event.preventDefault();
    setStatus('');

    if (!auth.token) {
      return setStatus('Please login to submit a report.');
    }

    const response = await fetch(`${API}/reports`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`
      },
      body: JSON.stringify({
        hospitalId: Number(selectedHospital),
        crowdLevel: reportCrowd,
        waitTime: Number(reportWait)
      })
    });

    const data = await response.json();
    if (!response.ok) return setStatus(data.error || 'Failed to submit report');
    setStatus('Report submitted. Predictions updated.');
    fetchHospitals();
    fetchCompare(city || 'Delhi');
  }

  return (
    <div className="container">
      <header>
        <h1>MediQueue India</h1>
        <p>Predicting hospital waiting times from community reports.</p>
      </header>

      <section className="card grid-2">
        <div>
          <h2>Search Hospitals</h2>
          <div className="inline">
            <input
              placeholder="Search by hospital or area"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select value={city} onChange={(event) => setCity(event.target.value)}>
              <option value="">All Cities</option>
              {cityOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className="list">
            {hospitals.map((hospital) => (
              <article key={hospital.id} className="item">
                <h3>{hospital.name}</h3>
                <p>
                  {hospital.area}, {hospital.city}
                </p>
                <p>
                  Predicted wait: <strong>{hospital.predictedWaitTime} mins</strong>
                </p>
                <span className={`tag ${crowdClass[hospital.crowdLevel]}`}>{hospital.crowdLevel}</span>
                <small>{hospital.reportsCount} community report(s)</small>
              </article>
            ))}
          </div>
        </div>

        <div>
          <h2>Report Current Crowd</h2>
          <form onSubmit={submitReport} className="stack">
            <select
              value={selectedHospital}
              onChange={(event) => setSelectedHospital(event.target.value)}
              required
            >
              <option value="">Select Hospital</option>
              {hospitals.map((hospital) => (
                <option key={hospital.id} value={hospital.id}>
                  {hospital.name}
                </option>
              ))}
            </select>
            <select value={reportCrowd} onChange={(event) => setReportCrowd(event.target.value)}>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </select>
            <input
              type="number"
              min="5"
              max="240"
              value={reportWait}
              onChange={(event) => setReportWait(event.target.value)}
            />
            <button type="submit">Submit Report</button>
          </form>

          <h2>User Login</h2>
          <form onSubmit={handleLogin} className="stack">
            <input
              placeholder="Username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <button type="submit">Login</button>
          </form>
          {status && <p className="status">{status}</p>}
        </div>
      </section>

      <section className="card">
        <h2>Compare Nearby Hospitals</h2>
        <p>Sorted by lowest predicted wait time in {city || 'Delhi'}.</p>
        <div className="compare-grid">
          {compare.map((hospital) => (
            <div key={hospital.id} className="compare-item">
              <h3>{hospital.name}</h3>
              <p>{hospital.area}</p>
              <p>{hospital.predictedWaitTime} mins</p>
              <span className={`tag ${crowdClass[hospital.crowdLevel]}`}>{hospital.crowdLevel}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Emergency Hospital Info</h2>
        <div className="list">
          {emergency.map((hospital) => (
            <article className="item" key={hospital.id}>
              <h3>{hospital.name}</h3>
              <p>
                {hospital.city} · {hospital.area}
              </p>
              <p>{hospital.emergencyInfo}</p>
            </article>
          ))}
        </div>
      </section>

      {auth.user?.role === 'admin' && adminStats && (
        <section className="card">
          <h2>Admin Dashboard</h2>
          <p>Total Hospitals: {adminStats.hospitalCount}</p>
          <p>Total Reports: {adminStats.reportCount}</p>
          <div className="list">
            {adminStats.latestReports.map((report) => (
              <article key={report.id} className="item">
                <h4>{report.hospitalName}</h4>
                <p>
                  {report.crowdLevel} crowd · {report.waitTime} mins
                </p>
                <small>{new Date(report.createdAt).toLocaleString()}</small>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default App;
