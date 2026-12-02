import React from 'react';
import { Building, FileCheck, HardHat } from 'lucide-react';
import { showToast } from '../../../services/store';
import { useContractorData } from './contractorData';
import { VerticalClientsWorkspace } from '../../common/clients/VerticalClientsWorkspace';
import { InspectorBigStat, InspectorCard, InspectorKeyValue, InspectorListItem, InspectorSection } from '../../ui/kinetic';
import { formatMoney } from '../../../utils/rules';

export const ContractorClientsView: React.FC = () => {
  const { projects, dgps, subcontractors } = useContractorData() as any;

  const safeProjects: any[] = Array.isArray(projects) ? projects : [];
  const safeDgps: any[] = Array.isArray(dgps) ? dgps : [];
  const safeSubs: any[] = Array.isArray(subcontractors) ? subcontractors : [];

  return (
    <VerticalClientsWorkspace
      tableName="contractor_clients"
      sourceVertical="construction_contractor"
      entityType="member"
      headerIcon={<HardHat size={22} />}
      title="Maîtres d'Ouvrage, Promoteurs & Sous-traitants BTP"
      subtitle="Marchés publics/privés, agréments CNAS/CACOBATPH, retenues de garantie & situations"
      singularLabel="Partenaire BTP"
      pluralLabel="Clients & Partenaires BTP"
      columns={[
        'Maître d’Ouvrage / Tiers',
        'Statut BTP',
        'Conformité & RFM',
        'Retenue / Situations',
        'Direction',
      ]}
      roleTabs={[
        { value: 'MaitreOuvragePublic', label: 'Maître d’Ouvrage Public', partyKind: 'government' },
        { value: 'PromoteurPrive', label: 'Promoteurs Privés', partyKind: 'company' },
        { value: 'SousTraitant', label: 'Sous-traitants', partyKind: 'company' },
        { value: 'BureauEtudes', label: 'BET / Contrôle', partyKind: 'company' },
      ]}
      primaryKpiLabel="Maîtres d'ouvrage actifs"
      secondaryKpiLabel="Retenues & Décomptes ouverts"
      darkKpiLabel="Encours Marchés & Situations"
      balanceLabel="Solde Décomptes / Retenue (DZD)"
      domainTabLabel="Chantiers & Situations"
      extraFields={[
        {
          key: 'agrement_number',
          label: 'N° Agrément / Qualification BTP',
          placeholder: 'CAT-IV-16-2026',
        },
        {
          key: 'cnas_number',
          label: 'N° CNAS',
          placeholder: '16-00981122',
        },
        {
          key: 'cacobatph_number',
          label: 'N° CACOBATPH',
          placeholder: 'CAC-16-441209',
        },
        {
          key: 'retention_rate_percent',
          label: 'Retenue de garantie (%)',
          type: 'number',
          defaultValue: '5',
        },
      ]}
      domainQuickAction={{
        id: 'chantier_sync',
        label: 'Chantiers Liés',
        icon: <Building className="w-[18px] h-[18px] text-[#096b40]" />,
        onTrigger: (client) => {
          const nameLower = client.fullName.trim().toLowerCase();
          const linked = safeProjects.filter(
            (p) => nameLower && p.clientName?.trim().toLowerCase() === nameLower
          );
          showToast({
            type: 'info',
            title: 'Chantiers BTP',
            message: `${client.fullName}: ${linked.length} chantier(s) enregistré(s)`,
          });
        },
      }}
      formatRowOverrides={(client) => ({
        metricSecondary: `Retenue ${client.meta?.retention_rate_percent ?? 5}% · ${client.meta?.agrement_number || 'Standard'}`,
      })}
      renderOverviewExtras={(client) => (
        <InspectorSection index={1} title="Agréments & Caisses Sociales BTP">
          <InspectorCard>
            <InspectorKeyValue label="Agrément BTP" value={String(client.meta?.agrement_number || '—')} />
            <InspectorKeyValue label="CNAS" value={String(client.meta?.cnas_number || '—')} />
            <InspectorKeyValue label="CACOBATPH" value={String(client.meta?.cacobatph_number || '—')} />
            <InspectorKeyValue label="Retenue de Garantie" value={`${client.meta?.retention_rate_percent ?? 5}%`} tone="warn" isLast />
          </InspectorCard>
        </InspectorSection>
      )}
      renderDomainTab={(client) => {
        const nameLower = client.fullName.trim().toLowerCase();
        const linkedSites = safeProjects.filter(
          (p) => nameLower && p.clientName?.trim().toLowerCase() === nameLower
        );
        const siteIds = new Set(linkedSites.map((s) => s.id));
        const linkedDgps = safeDgps.filter((d) => siteIds.has(d.projectId));
        const subMatch = safeSubs.find((s) => nameLower && s.companyName?.trim().toLowerCase() === nameLower);

        return (
          <>
            <InspectorSection index={0} title="Volume Marchés & Situations">
              <InspectorBigStat
                value={formatMoney(linkedSites.reduce((sum, s) => sum + Number(s.contractAmountDzd || 0), 0))}
                tone="accent"
                caption={`${linkedSites.length} chantier(s) · ${linkedDgps.length} décompte(s) DGP`}
              />
            </InspectorSection>

            {subMatch && (
              <InspectorSection index={0} title="Fiche Sous-traitant">
                <InspectorCard>
                  <InspectorKeyValue label="Corps d'état" value={subMatch.specialty || 'Gros Œuvre'} />
                  <InspectorKeyValue label="Contrat" value={formatMoney(subMatch.contractValueDzd || 0)} isLast />
                </InspectorCard>
              </InspectorSection>
            )}

            <InspectorSection index={1} title={`Chantiers (${linkedSites.length})`}>
              {linkedSites.length > 0 ? (
                <InspectorCard>
                  {linkedSites.map((site, idx) => (
                    <InspectorListItem
                      key={site.id}
                      title={`${site.projectCode || ''} · ${site.title}`}
                      subtitle={`${site.wilaya || ''} · ${site.progressPercent || 0}% avancement`}
                      metaRight={formatMoney(site.contractAmountDzd || 0)}
                      badge={{ label: site.status, tone: site.status === 'Completed' ? 'ok' : 'accent' }}
                      isLast={idx === linkedSites.length - 1}
                    />
                  ))}
                </InspectorCard>
              ) : (
                <div className="t-small text-black/55 dark:text-white/55 py-2 flex items-center gap-2">
                  <FileCheck className="w-4 h-4" />
                  Aucun chantier rattaché à ce partenaire.
                </div>
              )}
            </InspectorSection>
          </>
        );
      }}
    />
  );
};
