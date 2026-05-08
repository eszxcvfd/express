import { useLocation } from 'react-router-dom';
import { useModules } from './useModules';
import { useMemo } from 'react';

export const usePageTitle = (fallbackTitle: string) => {
  const { pathname } = useLocation();
  const { data: modules } = useModules();

  const title = useMemo(() => {
    if (!modules) return fallbackTitle;

    // Find module by routePath
    // We try exact match first, then prefix match
    const module = modules.find(m => 
      m.routePath === pathname || (pathname.startsWith(m.routePath) && m.routePath !== '/')
    );

    return module?.displayNameVi || fallbackTitle;
  }, [modules, pathname, fallbackTitle]);

  return title;
};
