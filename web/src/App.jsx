import {BrowserRouter,Routes,Route} from 'react-router-dom'
import {useState} from 'react'
import Sidebar from './components/Sidebar'
import TopBar from './components/TopBar'
import Overview from './pages/Overview'
import MapCard from './components/MapCard'
import Bins from './pages/Bins'
import RoutesPage from './pages/Routes'
import {useRoute} from './useRoute'
import Reports from './pages/Reports'
import {useFleet} from './api'
import {Settings} from './components/Notices'
import {useNotices} from './components/useNotices'
import './App.css'

export default function App() {
  const [open,setOpen]=useState(false)
  const fleet=useFleet()
  const notices=useNotices(fleet.bins,fleet.status)
  const route=useRoute(fleet.bin,fleet.status)
  function select(id){route.enable(false);fleet.select(id)}
  const props={...fleet,route,select}
  const map=<div className="content-grid"><MapCard {...props}/><RoutesPage {...props}/></div>
  return <BrowserRouter><div className="app">
    <button className="menu-toggle" aria-label="Open menu" onClick={()=>setOpen(true)}>☰</button>
    <Sidebar count={notices.count} open={open} onClose={()=>setOpen(false)}/>
    <div className="main"><TopBar {...props}/>
      <main className="content">
        <div role="status">{notices.warnings.map(w=><div key={w.id} className="bin-warning">{w.text}</div>)}</div>
        <Routes>
          <Route path="/" element={<Overview {...props}/>}/>
          <Route path="/bins" element={<Bins {...props}/>}/>
          <Route path="/notifications" element={<><Settings {...notices}/><Bins {...props} notifications/></>}/>
          <Route path="/map" element={map}/>
          <Route path="/routes" element={<><Bins {...props}/>{map}</>}/>
          <Route path="/reports" element={<Reports {...props}/>}/>
        </Routes>
      </main>
    </div>
    {open && <div className="sidebar-overlay" onClick={()=>setOpen(false)}/>}
  </div></BrowserRouter>
}

