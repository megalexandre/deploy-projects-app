import type { Projeto } from '@/types';
import type { ApprovalRequest, ApprovalStatus } from '../services/approvalsService';

const APPROVED_COMMENT = 'projeto aprovado no frontend e liberado para o fluxo operacional';
const REJECTED_COMMENT = 'solicitacao rejeitada na tela de aprovacoes';

const normalizeText = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const findDecisionItem = (project: Projeto, marker: string) =>
  project.timeline.find((item) =>
    item.comentarios?.some((comment) => normalizeText(comment.texto).includes(marker)),
  );

const getApprovalDecision = (
  project: Projeto,
): { status: ApprovalStatus; decidedAt?: string } | null => {
  if (project.status === 'aguardando_aprovacao') {
    return { status: 'pendente' };
  }

  const rejectedItem = findDecisionItem(project, REJECTED_COMMENT);
  if (rejectedItem) {
    return { status: 'rejeitado', decidedAt: rejectedItem.data };
  }

  const approvedItem = findDecisionItem(project, APPROVED_COMMENT);
  if (approvedItem) {
    return { status: 'aprovado', decidedAt: approvedItem.data };
  }

  return null;
};

export const toProjectApprovalRequest = (project: Projeto): ApprovalRequest | null => {
  const decision = getApprovalDecision(project);
  if (!decision) return null;

  const approvalRequest: ApprovalRequest = {
    id: `projeto-${project.id}`,
    entityType: 'projeto',
    entityId: project.id,
    entityLabel: project.protocolo,
    clientName: project.cliente.nome,
    createdAt: project.dataCriacao,
    createdByUserId: 'backend',
    createdByName: 'API',
    createdByRole: 'backend',
    status: decision.status,
  };

  if (decision.decidedAt) {
    approvalRequest.decidedAt = decision.decidedAt;
  }

  return approvalRequest;
};
