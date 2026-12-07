import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    
    expect(screen.getByText(/Cargando inicio/)).toBeInTheDocument();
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
      return Promise.resolve({ data: [] });
    });

    renderComponent();
    
    await waitFor(() => {
      expect(screen.getByText('Mis materias')).toBeInTheDocument();
      expect(screen.getByText('No estás inscrito en ninguna materia.')).toBeInTheDocument();
      expect(screen.getByText('No tienes ejercicios pendientes.')).toBeInTheDocument();
      expect(screen.queryByText('Últimos resultados')).not.toBeInTheDocument();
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
              ...[4, 3, 1, 2].map((id) => ({ id, name: `Homework ${id}`, subject_id: 1, subject_name: 'Math', subject_code: 'M1', deadline: id === 4 ? null : `0${id}/11/2023 17:00` })),
            ],
            recent_results: [
              { id: 1, exercise_name: 'Quiz 1', status: 'SCORE', score: 4.5, subject_name: 'Math', created_at: '2023-10-15' },
              { id: 2, exercise_name: 'Quiz 2', status: 'SUBMITTED', score: null, subject_name: 'Math', created_at: '2023-10-16' }
            ]
          }
        });
      }
      return Promise.resolve({ data: [] });
    });

    renderComponent();
    
    const pendingLink = await screen.findByRole('link', { name: 'Homework 1' });
    const visibleLinks = screen.getAllByRole('link', { name: /Homework/ }).filter((link) => !link.closest('details:not([open])'));
    expect(visibleLinks.map((link) => link.textContent)).toEqual(['Homework 1', 'Homework 2', 'Homework 3']);
    expect(pendingLink).toHaveAttribute('href', '/subjects/1/exercises/1');
    expect(pendingLink.closest('li')).toHaveTextContent(/Entrega:.*nov.*17:00/);
    expect(screen.queryByText(/2 faltas|M1/)).not.toBeInTheDocument();
    expect(screen.getByText('Homework 4')).not.toBeVisible();
    expect(screen.getByText('Quiz 1')).not.toBeVisible();

    const user = userEvent.setup();
    await user.click(screen.getByText('Más ejercicios pendientes (1)'));
    expect(screen.getByRole('link', { name: 'Homework 4' })).toHaveAttribute('href', '/subjects/1/exercises/4');
    await user.click(screen.getByText('Últimos resultados'));
    expect(screen.getByText('Nota: 4.50')).toBeVisible();
    expect(screen.getByText('Quiz 2').closest('li')).toHaveTextContent(/Entregado\s*Sin calificar/);
  });
});
