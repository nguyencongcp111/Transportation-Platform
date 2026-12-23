import {
  Alert,
  Button,
  Group,
  NativeSelect,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  TextInput,
} from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { catalogErrorMessage } from '@/areas/provider/catalog/catalogErrors'
import { FormDialog } from '@/shared/ui'
import { useFleetActions, useSeatClasses, useSeatLayoutTemplates } from './api'
import { gridProblem, newGrid, seatCodes } from './seatGrid'
import { SeatGridEditor } from './SeatGridEditor'
import classes from './SeatLayoutDialog.module.css'
import type { TemplateCode } from './types'

/** Creates a seat layout from a built-in template or from a drawn grid, then opens it. */
export function SeatLayoutDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const templates = useSeatLayoutTemplates()
  const seatClasses = useSeatClasses()
  const { createSeatLayout, createCustomSeatLayout } = useFleetActions()
  const [tab, setTab] = useState<'template' | 'custom'>('template')
  const [template, setTemplate] = useState<TemplateCode | ''>('')
  const [name, setName] = useState('')
  const [defaultClass, setDefaultClass] = useState('')
  const [deckTwoClass, setDeckTwoClass] = useState('')
  const [grid, setGrid] = useState(() => newGrid(8, 4))
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const custom = tab === 'custom'
  const chosen = templates.data?.find((t) => t.code === template)
  const twoDecks = chosen !== undefined && chosen.decks > 1
  const loadError = seatClasses.error ?? templates.error
  const classOptions = (seatClasses.data ?? []).map((c) => ({
    value: c.seatClassId,
    label: c.name,
  }))

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFailure(null)
    if (custom && gridProblem(grid)) return
    if (!name.trim() || !defaultClass || (!custom && !template)) {
      setFailure(
        custom
          ? 'Nhập tên và chọn hạng ghế mặc định.'
          : 'Chọn mẫu, nhập tên và chọn hạng ghế mặc định.',
      )
      return
    }
    const common = { name: name.trim(), defaultSeatClassId: defaultClass }
    setSaving(true)
    try {
      const created =
        custom || !template
          ? await createCustomSeatLayout({
              ...common,
              rows: grid.rows,
              cols: grid.cols,
              seatCount: grid.count,
              seats: seatCodes(grid),
            })
          : await createSeatLayout({
              ...common,
              templateCode: template,
              ...(twoDecks && deckTwoClass ? { deckSeatClassIds: { '2': deckTwoClass } } : {}),
            })
      void navigate(`/provider/seat-layouts/${created.layoutId}`)
    } catch (e) {
      setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const nameField = (
    <TextInput label="Tên sơ đồ" value={name} onChange={(e) => setName(e.currentTarget.value)} />
  )
  const classField = (
    <NativeSelect
      label="Hạng ghế mặc định"
      value={defaultClass}
      onChange={(e) => setDefaultClass(e.currentTarget.value)}
      data={[{ value: '', label: 'Chọn hạng ghế' }, ...classOptions]}
    />
  )

  return (
    <FormDialog title="Thêm sơ đồ ghế" size={custom ? 880 : 620} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Stack>
          <Tabs
            variant="pills"
            value={tab}
            onChange={(next) => {
              setFailure(null)
              setTab(next === 'custom' ? 'custom' : 'template')
            }}
            // What was typed lives in this component, so only the open tab has to exist.
            keepMounted={false}
            classNames={{ list: classes.list, tab: classes.tab }}
          >
            <Tabs.List mb="md">
              <Tabs.Tab value="template">Từ mẫu có sẵn</Tabs.Tab>
              <Tabs.Tab value="custom">Tự tạo sơ đồ</Tabs.Tab>
            </Tabs.List>
            {loadError && (
              <Alert color="red" mb="sm">
                {catalogErrorMessage(loadError)}
              </Alert>
            )}
            {seatClasses.data?.length === 0 && (
              <Text size="sm" c="dimmed" mb="sm">
                Cần tạo hạng ghế trước ở trang “Hạng ghế & Loại xe”.
              </Text>
            )}
            <Tabs.Panel value="template">
              <Stack gap="sm">
                <NativeSelect
                  label="Mẫu sơ đồ"
                  value={template}
                  onChange={(e) => setTemplate(e.currentTarget.value as TemplateCode | '')}
                  data={[
                    { value: '', label: 'Chọn mẫu' },
                    ...(templates.data ?? []).map((t) => ({
                      value: t.code,
                      label: `${t.name} (${t.seatCount} chỗ)`,
                    })),
                  ]}
                />
                {nameField}
                <SimpleGrid cols={{ base: 1, xs: twoDecks ? 2 : 1 }} spacing="sm">
                  {classField}
                  {twoDecks && (
                    <NativeSelect
                      label="Hạng ghế tầng 2"
                      value={deckTwoClass}
                      onChange={(e) => setDeckTwoClass(e.currentTarget.value)}
                      data={[{ value: '', label: 'Như mặc định' }, ...classOptions]}
                    />
                  )}
                </SimpleGrid>
              </Stack>
            </Tabs.Panel>
            <Tabs.Panel value="custom">
              <SeatGridEditor value={grid} onChange={setGrid}>
                {nameField}
                {classField}
              </SeatGridEditor>
            </Tabs.Panel>
          </Tabs>
          {failure && <Alert color="red">{failure}</Alert>}
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={onClose}>
              Huỷ
            </Button>
            <Button type="submit" loading={saving} disabled={custom && gridProblem(grid) !== null}>
              Tạo sơ đồ
            </Button>
          </Group>
        </Stack>
      </form>
    </FormDialog>
  )
}
