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

  http.get('*/api/v1/modules/:slug', ({ params }) => {
    const { slug } = params;
    const module = mockModules.find(m => m.slug === slug);
    if (!module) {
      return new HttpResponse(null, { status: 404 });
    }
    return HttpResponse.json(module);
  }),

  http.get('*/api/v1/audit/:table/:recordId', ({ params }) => {
    const { table, recordId } = params;
    // For testing, return mock audit entries for any valid recordId
    if (recordId === 'record-not-found') {
      return HttpResponse.json([]);
    }
    
    return HttpResponse.json([
      {
        id: '00000000-0000-0000-0000-00000000000a',
        actorId: 'u1',
        actorName: 'Quản trị viên',
        actionType: 'created',
        recordTable: table,
        recordId: recordId,
        createdAt: new Date().toISOString(),
      },
      {
        id: '00000000-0000-0000-0000-00000000000b',
        actorId: 'u1',
        actorName: 'Quản trị viên',
        actionType: 'updated',
        recordTable: table,
        recordId: recordId,
        diff: { enabled: true },
        createdAt: new Date().toISOString(),
      }
    ]);
  }),
];
