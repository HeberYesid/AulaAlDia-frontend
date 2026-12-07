import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import CompleteRegistration from '../CompleteRegistration';
import { api } from '../../api/axios';
import { useAuth } from '../../state/AuthContext';

vi.mock('../../state/AuthContext', () => ({ useAuth: vi.fn() }));

vi.mock('../../api/axios', () => ({
    api: { post: vi.fn() },
    setApiActiveTenantId: vi.fn(),
    AUTH_INVALIDATED_EVENT: 'aulaaldia:auth-invalidated'
}));

const renderPage = () => render(
    <MemoryRouter>
        <CompleteRegistration />
    </MemoryRouter>
);

describe('CompleteRegistration page', () => {
    const updateUser = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        useAuth.mockReturnValue({ user: { role: 'STUDENT' }, updateUser });
    });

    it.each([
        ['STUDENT', 'Continuar como estudiante', '/'],
        ['TEACHER', 'Volver al inicio', '/'],
        ['TUTOR', 'Volver al inicio', '/'],
        ['ADMIN', 'Volver al inicio', '/admin/dashboard'],
    ])('shows the invitation and the appropriate exit for %s', (role, linkName, destination) => {
        useAuth.mockReturnValue({ user: { role }, activeTenantId: 'tenant-test' });
        renderPage();

        expect(screen.getByLabelText('Código de invitación')).toBeVisible();
        expect(screen.getByRole('button', { name: 'Aplicar invitación' })).toBeVisible();
        expect(screen.getByRole('link', { name: linkName })).toHaveAttribute('href', destination);
        expect(screen.queryByText(/Tu cuenta de Google fue registrada como/)).not.toBeInTheDocument();
        expect(screen.getByText(/institución activa/)).not.toBeVisible();
    });

    it('reveals guidance without submitting the invitation', async () => {
        const user = userEvent.setup();
        renderPage();

        const help = screen.getByText('Ayuda con la invitación', { selector: 'summary' });
        const explanation = screen.getByText(/La invitación indica/);
        expect(explanation).not.toBeVisible();
        await user.click(help);
        expect(explanation).toBeVisible();
        expect(api.post).not.toHaveBeenCalled();
    });

    it('submits the invitation code successfully', async () => {
        const updatedUser = { role: 'TUTOR' };
        api.post.mockResolvedValueOnce({ data: { user: updatedUser } });
        const user = userEvent.setup();

        renderPage();

        await user.type(screen.getByLabelText('Código de invitación'), 'inv123');
        await user.click(screen.getByRole('button', { name: 'Aplicar invitación' }));

        expect(api.post).toHaveBeenCalledWith('/api/v1/auth/complete-google-registration/', {
            invitation_code: 'INV123'
        });
        expect(updateUser).toHaveBeenCalledWith(updatedUser);
    });
});
