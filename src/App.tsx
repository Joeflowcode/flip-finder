import { Routes, Route } from 'react-router'
import Home from './pages/Home'
import Results from './pages/Results'
import History from './pages/History'
import Haul from './pages/Haul'
import Alerts from './pages/Alerts'
import MapPage from './pages/Map'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/results" element={<Results />} />
      <Route path="/history" element={<History />} />
      <Route path="/haul" element={<Haul />} />
      <Route path="/alerts" element={<Alerts />} />
      <Route path="/map" element={<MapPage />} />
    </Routes>
  )
}
