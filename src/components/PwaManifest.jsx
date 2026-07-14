import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const DEFAULT_MANIFEST = '/manifest.webmanifest';
const ADMIN_MANIFEST = '/manifest-admin.webmanifest';

const getManifestHref = (pathname) => (pathname === '/admin' ? ADMIN_MANIFEST : DEFAULT_MANIFEST);

const PwaManifest = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    let manifest = document.querySelector('link[rel="manifest"]');

    if (!manifest) {
      manifest = document.createElement('link');
      manifest.rel = 'manifest';
      document.head.appendChild(manifest);
    }

    manifest.setAttribute('href', getManifestHref(pathname));
  }, [pathname]);

  return null;
};

export default PwaManifest;
