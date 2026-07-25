import { Routes, Route } from 'react-router'
import Home from './pages/Home'
import Results from './pages/Results'
import History from './pages/History'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/results" element={<Results />} />
      <Route path="/history" element={<History />} />
    </Routes>
  )
}
