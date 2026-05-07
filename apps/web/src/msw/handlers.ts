import { http, HttpResponse } from 'msw';
import { mockModules, mockStatuses, mockNotifications } from './mockData';

export const handlers = [
  http.get('*/api/v1/modules', ({ request }) => {
    const url = new URL(request.url);
    const search = url.searchParams.get('search') || '';
    const isActiveParam = url.searchParams.get('isActive');
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const limit = parseInt(url.searchParams.get('limit') || '10', 10);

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
  
  http.get('*/api/v1/notifications', () => {
    return HttpResponse.json({
      ok: true,
      data: mockNotifications.filter(n => !n.dismissed),
      meta: {
        total: mockNotifications.filter(n => !n.dismissed).length,
        page: 1,
        limit: 100,
      }
    });
  }),

  http.patch('*/api/v1/notifications/:id/dismiss', ({ params }) => {
    const { id } = params;
    const notification = mockNotifications.find(n => n.id === id);
    if (notification) {
      notification.dismissed = true;
    }
    return HttpResponse.json({ ok: true, data: notification });
  }),

  http.patch('*/api/v1/notifications/dismiss-all', () => {
    mockNotifications.forEach(n => {
      n.dismissed = true;
    });
    return HttpResponse.json({ ok: true, data: { dismissed: mockNotifications.length } });
  }),

  http.post('*/api/v1/modules', async ({ request }) => {
    const body = await request.json() as any;
    const newModule = {
      id: crypto.randomUUID(),
      ...body,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    mockModules.push(newModule);
    return HttpResponse.json({ ok: true, data: newModule }, { status: 201 });
  }),

  http.patch('*/api/v1/modules/:slug', async ({ params, request }) => {
    const { slug } = params;
    const body = await request.json() as any;
    const index = mockModules.findIndex(m => m.slug === slug);
    if (index === -1) {
      return new HttpResponse(null, { status: 404 });
    }
    mockModules[index] = { ...mockModules[index], ...body };
    return HttpResponse.json({ ok: true, data: mockModules[index] });
  }),

  http.post('*/api/v1/auth/logout', () => {
    return HttpResponse.json({ ok: true });
  }),
];
