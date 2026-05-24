import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import HymnDetail from './pages/HymnDetail';
import HymnEditor from './pages/HymnEditor';
import Presentation from './pages/Presentation';
import '@/App.css';

function App() {
  return (
    <div className="App min-h-screen bg-[#FAFAFA] text-[#1A1A1A]" data-testid="app-root">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/himno/:id" element={<HymnDetail />} />
          <Route path="/himno/:id/editar" element={<HymnEditor />} />
          <Route path="/presentar/:id" element={<Presentation />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
