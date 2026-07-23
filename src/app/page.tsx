'use client'
import { useCallback, useState } from 'react'
import { Sidebar, type SidebarTab } from '../components/Sidebar'
import { UnitList } from '../components/UnitList'
import { GlassBox } from '../components/GlassBox'
import { ChatPanel } from '../components/ChatPanel'
import { AgentList } from '../components/AgentList'
import { AgentDetail } from '../components/AgentDetail'

type CockpitSelection = {
  tab: SidebarTab
  selectedUnit?: string
  selectedAgent?: string
}

export default function Home() {
  const [selection, setSelection] = useState<CockpitSelection>({ tab: 'units' })
  const [unitsRefreshKey, setUnitsRefreshKey] = useState(0)
  const [createSignal, setCreateSignal] = useState(0)

  const createAgent = useCallback(() => {
    setSelection(s => ({ ...s, tab: 'agents', selectedAgent: undefined }))
    setCreateSignal(k => k + 1)
  }, [])

  const changeTab = useCallback((tab: SidebarTab) => {
    setSelection(s => ({ ...s, tab }))
  }, [])

  const selectUnit = useCallback((id: string) => {
    setSelection(s => ({ ...s, selectedUnit: id }))
  }, [])

  const backToUnits = useCallback(() => {
    setSelection(s => ({ ...s, selectedUnit: undefined }))
  }, [])

  const selectAgent = useCallback((id: string) => {
    setSelection(s => ({ ...s, tab: 'agents', selectedAgent: id }))
  }, [])

  const backToAgents = useCallback(() => {
    setSelection(s => ({ ...s, selectedAgent: undefined }))
  }, [])

  const onSynced = useCallback(() => {
    setUnitsRefreshKey(k => k + 1)
  }, [])

  return (
    <div className="cockpit">
      <Sidebar
        tab={selection.tab}
        selectedAgent={selection.selectedAgent}
        onTabChange={changeTab}
        onSelectAgent={selectAgent}
        onCreateAgent={createAgent}
        onSynced={onSynced}
      />

      <main className="workspace">
        <div className="workspace__inner">
          {selection.tab === 'units' && selection.selectedUnit && (
            <GlassBox key={selection.selectedUnit} unitId={selection.selectedUnit} onBack={backToUnits} />
          )}

          {selection.tab === 'units' && !selection.selectedUnit && (
            <>
              <div className="workspace__header">
                <span className="workspace__title">Units</span>
                <span className="workspace__sub">Your Wheelhouse-managed portfolio</span>
              </div>
              <UnitList key={unitsRefreshKey} onSelect={selectUnit} />
            </>
          )}

          {selection.tab === 'agents' && selection.selectedAgent && (
            <AgentDetail
              key={selection.selectedAgent}
              agentId={selection.selectedAgent}
              onBack={backToAgents}
              onNavigate={selectAgent}
            />
          )}

          {selection.tab === 'agents' && !selection.selectedAgent && (
            <>
              <div className="workspace__header">
                <span className="workspace__title">Agents</span>
                <span className="workspace__sub">Your Helm workforce</span>
              </div>
              <AgentList onSelect={selectAgent} openCreateSignal={createSignal} />
            </>
          )}
        </div>
      </main>

      <ChatPanel />
    </div>
  )
}
