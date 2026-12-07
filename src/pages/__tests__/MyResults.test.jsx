import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import MyResults from '../MyResults';
import { api } from '../../api/axios';
import { useAuth } from '../../state/AuthContext';

vi.mock('../../state/AuthContext', () => ({ useAuth: vi.fn() }));

vi.mock('../../api/axios', () => ({
  api: {
    get: vi.fn(),
  }
}));

describe('MyResults page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ user: { role: 'STUDENT' } });
  });

  it('renders loading initially', () => {
    api.get.mockImplementation(() => new Promise(() => {}));
    render(
      <MemoryRouter>
        <MyResults />
      </MemoryRouter>
    );

    expect(screen.getByText('Cargando resultados...')).toBeInTheDocument();
  });

  it('renders empty state when no enrollments', async () => {
    api.get.mockResolvedValueOnce({ data: { enrollments: [] } });

    render(
      <MemoryRouter>
        <MyResults />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('No estás inscrito en ninguna materia')).toBeInTheDocument();
    });
  });

  it('renders statistics and subjects', async () => {
    const enrollments = [
      { 
        enrollment_id: 1, 
        subject_id: 101, 
        subject_name: 'Math', 
        stats: {
          grade: 4.5,
          average_score: 4.0,
          graded_count: 5,
          total_exercises: 5,
          bulletin_official_status: 'ISSUED',
          can_download_official_pdf: true,
          bulletin_id: 88,
        }
      }
    ];
    api.get.mockResolvedValueOnce({ data: { enrollments } });

    render(
      <MemoryRouter>
        <MyResults />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Resultados por materia')).toBeInTheDocument();
      expect(screen.getByText('Math')).toBeInTheDocument();
      expect(screen.getByText('5/5 calificados')).toBeInTheDocument();
      expect(screen.getByText('Emitido')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Descargar boletín oficial/i })).toBeInTheDocument();
    });
    const summary = screen.getByText('Resumen general');
    expect(screen.getByText('Nota final promedio: 4.50')).not.toBeVisible();
    await userEvent.setup().click(summary);
    expect(screen.getByText('Nota final promedio: 4.50')).toBeVisible();
  });

  it('shows financial hold warning for issued bulletin without download permission', async () => {
    const enrollments = [
      {
        enrollment_id: 2,
        subject_id: 202,
        subject_name: 'History',
        stats: {
          grade: 3.2,
          average_score: 3.1,
          graded_count: 3,
          total_exercises: 4,
          bulletin_official_status: 'ISSUED',
          can_download_official_pdf: false,
          financial_hold_active: true,
          financial_hold_message: 'Bloqueado por deuda financiera',
        }
      }
    ];
    api.get.mockResolvedValueOnce({ data: { enrollments } });

    render(
      <MemoryRouter>
        <MyResults />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('History')).toBeInTheDocument();
      expect(screen.getByText(/Bloqueado por deuda financiera/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Descargar boletín oficial/i })).not.toBeInTheDocument();
    });
  });

  it('identifica a cada estudiante sin mezclar sus notas para el acudiente', async () => {
    useAuth.mockReturnValue({ user: { role: 'TUTOR' } });
    api.get.mockResolvedValueOnce({ data: { enrollments: [
      { enrollment_id: 1, subject_name: 'Matemáticas', student_name: 'Ana Pérez', stats: { grade: 4.5 } },
      { enrollment_id: 2, subject_name: 'Matemáticas', student_name: 'Luis Pérez', stats: { grade: 3.2 } },
    ] } });

    render(<MemoryRouter><MyResults /></MemoryRouter>);

    expect((await screen.findByText('Ana Pérez')).closest('tr')).toHaveTextContent('Nota: 4.50');
    expect(screen.getByText('Luis Pérez').closest('tr')).toHaveTextContent('Nota: 3.20');
    expect(screen.queryByText('Resumen general')).not.toBeInTheDocument();
  });

  it('calls exportToCSV when button is clicked', async () => {
    const enrollments = [
      { enrollment_id: 1, subject_name: 'Math', stats: { grade: 4.5 } }
    ];
    api.get.mockResolvedValueOnce({ data: { enrollments } });

    // Mock URL.createObjectURL
    global.URL.createObjectURL = vi.fn(() => 'blob:test');

    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <MyResults />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Exportar CSV')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Exportar CSV'));

    // Test creates a blob and object URL. Just ensure no error is thrown by verifying mock was called.
    expect(global.URL.createObjectURL).toHaveBeenCalled();
  });
});
