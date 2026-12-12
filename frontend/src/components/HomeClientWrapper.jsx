'use client';

import React from 'react';
import Home from '../views/Home';

export default function HomeClientWrapper({ initialProducts }) {
  return <Home initialProducts={initialProducts} />;
}
