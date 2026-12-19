import { describe, expect, it } from 'vitest';
import type { Projeto } from '@/types';
import { normalizeProjeto } from '@/features/projects/services/projectNormalizer';
import { toProjectApprovalRequest } from './projectApproval';

const makeProject = (overrides: Partial<Projeto> = {}): Projeto =>
  ({
    id: 'project-1',
    protocolo: 'OPJ-001',
    cliente: { id: 'client-1', nome: 'Cliente Teste' },
    status: 'aguardando_aprovacao',
    timeline: [],
    dataCriacao: '2026-12-18T10:00:00.000Z',
    dataAtualizacao: '2026-12-18T10:00:00.000Z',
    ...overrides,
  }) as Projeto;

describe('toProjectApprovalRequest', () => {
  it('mantem um projeto aguardando aprovacao como pendente', () => {
    expect(toProjectApprovalRequest(makeProject())).toMatchObject({
      entityId: 'project-1',
      status: 'pendente',
    });
  });

  it('reconstroi uma aprovacao persistida no historico depois de recarregar a pagina', () => {
    const decidedAt = '2026-12-18T14:00:00.000Z';
    const request = toProjectApprovalRequest(
      makeProject({
        status: 'em_analise_documentacao',
        timeline: [
          {
            id: 'status-approved',
            etapa: 'Em Analise da Documentacao',
            data: decidedAt,
            status: 'em_andamento',
            comentarios: [
              {
                id: 'comment-approved',
                texto: 'Projeto aprovado no frontend e liberado para o fluxo operacional.',
                data: decidedAt,
              },
            ],
          },
        ],
      }),
    );

    expect(request).toMatchObject({ status: 'aprovado', decidedAt });
  });

  it('reconstroi a aprovacao a partir da resposta real da API', () => {
    const decidedAt = '2026-12-18T14:00:00.000Z';
    const project = normalizeProjeto({
      id: 'project-1',
      utility_protocol: 'OPJ-001',
      status: 'em_analise_documentacao',
      created_at: '2026-12-18T10:00:00.000Z',
      updated_at: decidedAt,
      client: { id: 'client-1', name: 'Cliente Teste' },
      statuses: [
        {
          id: 'status-pending',
          name: 'aguardando_aprovacao',
          created_at: '2026-12-18T10:00:00.000Z',
          comments: [],
        },
        {
          id: 'status-approved',
          name: 'em_analise_documentacao',
          created_at: decidedAt,
          comments: [
            {
              id: 'comment-approved',
              body: 'Projeto aprovado no frontend e liberado para o fluxo operacional.',
              created_at: decidedAt,
            },
          ],
        },
      ],
    });

    expect(project.timeline.map((item) => item.etapa)).toEqual([
      'Aguardando Aprovação',
      'Em Análise da Documentação',
    ]);
    expect(toProjectApprovalRequest(project)).toMatchObject({
      status: 'aprovado',
      decidedAt,
    });
  });

  it('reconstroi uma rejeicao persistida no historico', () => {
    const decidedAt = '2026-12-18T15:00:00.000Z';
    const request = toProjectApprovalRequest(
      makeProject({
        status: 'projeto_encerrado',
        timeline: [
          {
            id: 'status-rejected',
            etapa: 'Projeto Encerrado',
            data: decidedAt,
            status: 'concluido',
            comentarios: [
              {
                id: 'comment-rejected',
                texto: 'Solicitação rejeitada na tela de aprovações.',
                data: decidedAt,
              },
            ],
          },
        ],
      }),
    );

    expect(request).toMatchObject({ status: 'rejeitado', decidedAt });
  });

  it('nao trata uma mudanca operacional comum como decisao de aprovacao', () => {
    expect(
      toProjectApprovalRequest(makeProject({ status: 'em_analise_documentacao', timeline: [] })),
    ).toBeNull();
  });
});
