import React from 'react';
import { MessageSquare } from 'lucide-react';

const EmptyState = ({ hasConversations }) => {
    return (
        <div className="msg-empty-state">
            <div className="msg-empty-card">
                <div className="msg-empty-icon-wrapper">
                    <MessageSquare size={48} strokeWidth={1.5} aria-hidden="true" />
                </div>
                <p className="msg-empty-description">
                    {hasConversations ? 'Selecciona una conversación para leer sus mensajes.' : 'Inicia una conversación con el botón +.'}
                </p>
            </div>
        </div>
    );
};

export default EmptyState;
