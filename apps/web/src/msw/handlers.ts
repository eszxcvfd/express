import { http, HttpResponse } from 'msw';
import { mockModules, mockStatuses } from './mockData';

export const handlers = [
  http.get('*/api/v1/modules', ({ request }) => {
    const url = new URL(request.url);
    const search = url.searchParams.get('search') || '';
    const isActiveParam = url.searchParams.get('isActive');
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '10');

    let filtered = [...mockModules];
    if (search) {
      filtered = filtered.filter(m => 
        m.displayNameVi.toLowerCase().includes(search.toLowerCase()) ||
        m.slug.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (isActiveParam === 'true') {
      filtered = filtered.filter(m => m.enabled === true);
    } else if (isActiveParam === 'false') {
      filtered = filtered.filter(m => m.enabled === false);
    }

    const total = filtered.length;
    const totalPages = Math.ceil(total / limit);
    const start = (page - 1) * limit;
    const end = start + limit;
    const data = filtered.slice(start, end);

    return HttpResponse.json({
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
      },
    });
  }),

  http.get('*/api/v1/statuses', () => {
    return HttpResponse.json(mockStatuses);
  }),
];
