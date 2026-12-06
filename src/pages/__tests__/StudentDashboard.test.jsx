import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StudentDashboard from '../StudentDashboard';
import { api } from '../../api/axios';
import { useAuth } from '../../state/AuthContext';

vi.mock('../../api/axios', () => ({
  api: {
    get: vi.fn(),
  },
  AUTH_INVALIDATED_EVENT: 'aulaaldia:auth-invalidated',
  setApiActiveTenantId: vi.fn()
}));

vi.mock('../../state/AuthContext', () => ({
  useAuth: vi.fn()
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const renderComponent = () => render(
  <MemoryRouter>
    <StudentDashboard />
  </MemoryRouter>
);

describe('StudentDashboard page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: { id: 1, first_name: 'Test', role: 'STUDENT' },
      activeTenantBranding: { displayName: 'Colegio Senderos' },
      logout: vi.fn(),
      lastLoginAt: null,
      lastLoginIp: null
    });
  });

  it('renders loading state initially', () => {
    api.get.mockImplementation(() => new Promise(() => {}));
    
    renderComponent();
    
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu panel académico');
  });

  it('shows actionable context for an unavailable dashboard', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    api.get.mockImplementation((url) => url.includes('/student-dashboard/')
      ? Promise.reject({ response: { status: 503, data: { detail: 'Ha ocurrido un error interno.' } } })
      : Promise.resolve({ data: [] }));

    try {
      renderComponent();

      expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos mostrar tus materias y ejercicios aquí.');
      expect(screen.getByText('Colegio Senderos')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Volver a intentar' })).toBeEnabled();
      expect(screen.getByRole('link', { name: 'Ir a Mis materias' })).toHaveAttribute('href', '/my-subjects');
    } finally {
      error.mockRestore();
    }
  });

  it('renders empty data states correctly', async () => {
    api.get.mockImplementation((url) => {
      if (url.includes('/student-dashboard/')) {
        return Promise.resolve({
          data: {
            summary: {},
            subjects_progress: [],
            pending_exercises: [],
            recent_results: []
          }
        });
      }
      // WelcomePanel notifications
      return Promise.resolve({ data: [] });
    });

    renderComponent();
    
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Mis materias' })).toBeInTheDocument();
      expect(screen.getByText('Aún no tienes materias')).toBeInTheDocument();
      expect(screen.getByText('Estás al día')).toBeInTheDocument();
      expect(screen.getByText('No tienes resultados aún')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Ver todos los resultados' })).not.toBeInTheDocument();
    });
  });

  it('renders dashboard data correctly', async () => {
    api.get.mockImplementation((url) => {
      if (url.includes('/student-dashboard/')) {
        return Promise.resolve({
          data: {
            summary: {},
            subjects_progress: [
              { subject_id: 1, subject_name: 'Math', total_absences: 2, unjustified_absences: 1 }
            ],
            pending_exercises: [
              { id: 2, name: 'Homework 2', subject_id: 1, subject_name: 'Math', subject_code: 'M1', deadline: '17/11/2023 13:00' },
              { id: 3, name: 'Homework 3', subject_id: 1, subject_name: 'Math', subject_code: 'M1', deadline: null },
              { id: 1, name: 'Homework 1', subject_id: 1, subject_name: 'Math', subject_code: 'M1', deadline: '01/11/2023 09:00' }
            ],
            recent_results: [
              { id: 1, exercise_name: 'Quiz 1', status: 'SCORE', score: 4.5, subject_name: 'Math', created_at: '2023-10-15' },
              { id: 2, exercise_name: 'Quiz 2', status: 'SUBMITTED', score: null, subject_name: 'Math', created_at: '2023-10-16' }
            ]
          }
        });
      }
      // WelcomePanel notifications
      return Promise.resolve({ data: [] });
    });

    renderComponent();
    
    await waitFor(() => {
      expect(screen.getAllByText('Math').length).toBeGreaterThan(0);
      expect(screen.getByText(/2 faltas/i)).toBeInTheDocument();
      expect(screen.getByText('Homework 1')).toBeInTheDocument();
      expect(screen.getByText('Quiz 1')).toBeInTheDocument();
      expect(screen.getByText('Nota 4,50')).toBeInTheDocument();
      expect(screen.getByText('Quiz 2').closest('li')).toHaveTextContent('Entregado Sin calificar');
    });

    const pendingLink = screen.getByRole('link', { name: /Homework 1/i });
    expect(pendingLink).toHaveAttribute('href', '/subjects/1/exercises/1');
    expect(pendingLink).toHaveTextContent(/1.*nov.*09:00/);
    expect(pendingLink).toHaveTextContent('Vence primero');
    expect(screen.getAllByRole('link', { name: /Homework/ })).toEqual([
      pendingLink,
      screen.getByRole('link', { name: /Homework 2/ }),
      screen.getByRole('link', { name: /Homework 3/ }),
    ]);
  });

  it('identifies the individual unread notification in the compact list', async () => {
    api.get.mockImplementation((url) => {
      if (url.includes('/student-dashboard/')) {
        return Promise.resolve({ data: { subjects_progress: [], pending_exercises: [], recent_results: [] } });
      }
      if (url.endsWith('/notifications/')) {
        return Promise.resolve({ data: [
          { id: 1, title: 'Nueva calificación', link: '/my', is_read: false },
          { id: 2, title: 'Ejercicio nuevo', link: '/subjects/1', is_read: true },
        ] });
      }
      return Promise.resolve({ data: [] });
    });

    renderComponent();

    expect(await screen.findByRole('link', { name: /Sin leer: Nueva calificación/ })).toHaveAttribute('href', '/my');
    expect(screen.getByRole('link', { name: /Ejercicio nuevo/ })).not.toHaveAccessibleName(/Sin leer/);
    expect(screen.queryByText('1 sin leer')).not.toBeInTheDocument();
  });

  it('does not announce a first deadline when the dashboard omits exercises', async () => {
    api.get.mockImplementation((url) => Promise.resolve({
      data: url.includes('/student-dashboard/') ? {
        summary: { total_pending: 11 },
        subjects_progress: [],
        pending_exercises: [{ id: 1, name: 'Homework', subject_id: 1, deadline: '01/11/2023 09:00' }],
        recent_results: [],
      } : [],
    }));

    renderComponent();

    expect(await screen.findByRole('link', { name: /Homework/ })).not.toHaveTextContent('Vence primero');
    expect(screen.getByText(/Se muestran 1 de 11/)).toBeInTheDocument();
  });
});
