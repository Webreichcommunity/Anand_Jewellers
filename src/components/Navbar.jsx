import React from 'react';
import { Link, useLocation } from 'react-router-dom';

const Navbar = () => {
  const location = useLocation();

  if (location.pathname === '/login' || location.pathname === '/') return null;

  return (
    <nav className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          <div className="flex space-x-8">
            <Link to="/admin" className="text-gray-700 hover:text-amber-700 px-3 py-2 rounded-md">
              डॅशबोर्ड
            </Link>
            <Link to="/settings" className="text-gray-700 hover:text-amber-700 px-3 py-2 rounded-md">
              सेटिंग्ज
            </Link>
            <Link to="/" className="text-gray-700 hover:text-amber-700 px-3 py-2 rounded-md">
              युजर व्ह्यू
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
