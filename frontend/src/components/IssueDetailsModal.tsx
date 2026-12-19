import { useEffect } from 'react';
import { Button, Modal, Progress, Space, Tag, Typography } from 'antd';
import type { ClassifyResult, IssueType } from '../api/classify';

const { Paragraph, Text } = Typography;

export interface HistoryItem extends ClassifyResult {
  id: string;
  body: string;
}

export const ISSUE_TYPE_COLOR: Record<IssueType, string> = {
  bug: 'red',
  task: 'blue',
  feature: 'green',
  unknown: 'orange',
};

export const UNKNOWN_TRIAGE_NOTE = 'Будет назначен лейбл needs-triage без комментария';

export function formatConfidencePercent(confidence: number): number {
  return Math.round(confidence * 100);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('ru-RU', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(date);
}

interface IssueDetailsModalProps {
  item: HistoryItem | null;
  onClose: () => void;
}

export function IssueDetailsModal({ item, onClose }: IssueDetailsModalProps) {
  const percent = item ? formatConfidencePercent(item.confidence) : 0;

  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, onClose]);

  return (
    <Modal
      open={item !== null}
      title="Детали обращения"
      onCancel={onClose}
      keyboard
      destroyOnHidden
      footer={
        <Button type="primary" onClick={onClose}>
          Закрыть
        </Button>
      }
    >
      {item && (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <div>
            <Text type="secondary">Заголовок</Text>
            <Paragraph strong className="modal-body-text" style={{ marginTop: 4 }}>
              {item.title}
            </Paragraph>
          </div>

          <div>
            <Text type="secondary">Описание</Text>
            <Paragraph className="modal-body-text" style={{ marginTop: 4 }}>
              {item.body.trim().length > 0 ? item.body : 'Описание не указано'}
            </Paragraph>
          </div>

          <div>
            <Text type="secondary">Тип обращения</Text>
            <div style={{ marginTop: 6 }}>
              <Space wrap>
                <Tag color={ISSUE_TYPE_COLOR[item.type]}>{item.type}</Tag>
                {item.type === 'unknown' && (
                  <Text type="warning">{UNKNOWN_TRIAGE_NOTE}</Text>
                )}
              </Space>
            </div>
          </div>

          <div className="confidence-block">
            <Text type="secondary">Уверенность классификатора</Text>
            <Progress
              percent={percent}
              status={item.type === 'unknown' ? 'active' : 'normal'}
              aria-label={`Уверенность ${percent}%`}
            />
          </div>

          <div>
            <Text type="secondary">Время классификации</Text>
            <div style={{ marginTop: 4 }}>
              <Text>{formatDateTime(item.classifiedAt)}</Text>
            </div>
          </div>
        </Space>
      )}
    </Modal>
  );
}
