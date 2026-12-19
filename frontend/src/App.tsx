import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Empty,
  Form,
  Input,
  Layout,
  List,
  Progress,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import { classifyIssue } from './api/classify';
import {
  formatConfidencePercent,
  formatDateTime,
  ISSUE_TYPE_COLOR,
  IssueDetailsModal,
  UNKNOWN_TRIAGE_NOTE,
  type HistoryItem,
} from './components/IssueDetailsModal';

const { Header, Content } = Layout;
const { Title, Text, Paragraph } = Typography;

interface IssueFormValues {
  title: string;
  body?: string;
}

type RequestStatus = 'idle' | 'loading' | 'success' | 'error';

export function App() {
  const [form] = Form.useForm<IssueFormValues>();
  const [status, setStatus] = useState<RequestStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [latestResult, setLatestResult] = useState<HistoryItem | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);

  // Синхронный ref-гард против двойного клика / повторного Enter до ререндера
  const inFlightRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const itemCounterRef = useRef(0);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleFinish = useCallback(
    async (values: IssueFormValues) => {
      if (inFlightRef.current) {
        return;
      }

      const trimmedTitle = values.title.trim();
      const trimmedBody = (values.body ?? '').trim();

      inFlightRef.current = true;
      setStatus('loading');
      setErrorMessage('');

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const result = await classifyIssue(
          { title: trimmedTitle, body: trimmedBody },
          controller.signal,
        );

        itemCounterRef.current += 1;
        const entry: HistoryItem = {
          ...result,
          id: `${result.classifiedAt}-${itemCounterRef.current}`,
          body: trimmedBody,
        };

        setLatestResult(entry);
        setHistory((prev) => [entry, ...prev]);
        setStatus('success');
        form.resetFields();
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Произошла ошибка при обращении к классификатору';
        setErrorMessage(message);
        setStatus('error');
      } finally {
        inFlightRef.current = false;
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [form],
  );

  const handleRetry = useCallback(() => {
    if (inFlightRef.current) {
      return;
    }
    form.submit();
  }, [form]);

  const handleCloseModal = useCallback(() => {
    setSelectedItem(null);
  }, []);

  const isLoading = status === 'loading';

  return (
    <Layout className="app-layout">
      <Header className="app-header">
        <div className="app-header-inner">
          <div>
            <Title level={3} style={{ margin: 0 }}>
              Классификатор GitHub Issues
            </Title>
            <Text type="secondary">
              Веб-интерфейс поверх API-сценария n8n (Практика 8)
            </Text>
          </div>
          <Tag color="blue">Ant Design</Tag>
        </div>
      </Header>

      <Content className="app-content">
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <Card className="app-card" title="Отправить обращение на классификацию">
            <Form<IssueFormValues>
              form={form}
              layout="vertical"
              requiredMark
              initialValues={{ title: '', body: '' }}
              onFinish={handleFinish}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && inFlightRef.current) {
                  e.preventDefault();
                }
              }}
            >
              <Form.Item
                label="Заголовок Issue"
                name="title"
                validateTrigger={['onSubmit']}
                rules={[
                  {
                    validator: async (_, value: string | undefined) => {
                      const trimmed = (value ?? '').trim();
                      if (trimmed.length === 0) {
                        throw new Error('Введите заголовок Issue');
                      }
                      if (trimmed.length < 3) {
                        throw new Error('Заголовок должен содержать минимум 3 символа');
                      }
                      if (trimmed.length > 120) {
                        throw new Error('Заголовок должен быть не длиннее 120 символов');
                      }
                    },
                  },
                ]}
              >
                <Input
                  placeholder="Например: 500 Internal Server Error при логине с пустым паролем"
                  disabled={isLoading}
                  autoComplete="off"
                />
              </Form.Item>

              <Form.Item
                label="Описание Issue"
                name="body"
                validateTrigger={['onSubmit']}
                rules={[
                  {
                    validator: async (_, value: string | undefined) => {
                      const trimmed = (value ?? '').trim();
                      if (trimmed.length > 2000) {
                        throw new Error('Описание должно быть не длиннее 2000 символов');
                      }
                    },
                  },
                ]}
              >
                <Input.TextArea
                  rows={4}
                  showCount
                  maxLength={2000}
                  placeholder="Опишите шаги воспроизведения, ожидаемое и фактическое поведение..."
                  disabled={isLoading}
                />
              </Form.Item>

              <Form.Item style={{ marginBottom: 0 }}>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={isLoading}
                  disabled={isLoading}
                  className="app-submit-btn"
                >
                  Классифицировать
                </Button>
              </Form.Item>
            </Form>
          </Card>

          {status === 'loading' && (
            <Alert
              type="info"
              showIcon
              role="status"
              message="Классифицируем обращение..."
              description={
                <Space align="center" style={{ marginTop: 4 }}>
                  <Spin size="small" />
                  <Text type="secondary">
                    Ожидаем ответ от n8n. Повторная отправка временно заблокирована.
                  </Text>
                </Space>
              }
            />
          )}

          {status === 'error' && (
            <Alert
              type="error"
              showIcon
              role="alert"
              message="Не удалось классифицировать обращение"
              description={errorMessage}
              action={
                <div className="app-alert-action">
                  <Button size="small" onClick={handleRetry} disabled={isLoading}>
                    Повторить попытку
                  </Button>
                </div>
              }
            />
          )}

          {status === 'success' && latestResult && (
            <>
              <Alert
                type="success"
                showIcon
                role="status"
                message="Обращение успешно классифицировано"
                description="Результат добавлен в историю проверок ниже."
              />

              <Card
                className="app-card"
                title="Последний результат"
                extra={
                  <Tag color={ISSUE_TYPE_COLOR[latestResult.type]}>
                    {latestResult.type}
                  </Tag>
                }
              >
                <Space direction="vertical" size="small" style={{ width: '100%' }}>
                  <Paragraph strong className="result-title" style={{ marginBottom: 4 }}>
                    {latestResult.title}
                  </Paragraph>

                  {latestResult.type === 'unknown' && (
                    <Text type="warning">{UNKNOWN_TRIAGE_NOTE}</Text>
                  )}

                  <div className="confidence-block">
                    <Text type="secondary">Уверенность классификатора:</Text>
                    <Progress
                      percent={formatConfidencePercent(latestResult.confidence)}
                      aria-label={`Уверенность ${formatConfidencePercent(latestResult.confidence)}%`}
                    />
                  </div>

                  <Text type="secondary">
                    Классифицировано: {formatDateTime(latestResult.classifiedAt)}
                  </Text>
                </Space>
              </Card>
            </>
          )}

          <Card
            className="app-card"
            title="История проверок"
            extra={<Text type="secondary">{history.length}</Text>}
          >
            {history.length === 0 ? (
              <Empty description="Пока нет проверенных обращений" />
            ) : (
              <List
                dataSource={history}
                renderItem={(item) => {
                  const percent = formatConfidencePercent(item.confidence);
                  return (
                    <List.Item
                      className="history-item"
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedItem(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedItem(item);
                        }
                      }}
                      actions={[
                        <Button
                          key="details"
                          type="link"
                          size="small"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedItem(item);
                          }}
                        >
                          Подробнее
                        </Button>,
                      ]}
                    >
                      <List.Item.Meta
                        title={
                          <Space wrap size="small">
                            <Tag color={ISSUE_TYPE_COLOR[item.type]}>{item.type}</Tag>
                            <Text strong className="result-title">
                              {item.title}
                            </Text>
                          </Space>
                        }
                        description={
                          <Space wrap size="small">
                            <Text type="secondary">Уверенность: {percent}%</Text>
                            <Text type="secondary">•</Text>
                            <Text type="secondary">
                              {formatDateTime(item.classifiedAt)}
                            </Text>
                            {item.type === 'unknown' && (
                              <Text type="warning">• {UNKNOWN_TRIAGE_NOTE}</Text>
                            )}
                          </Space>
                        }
                      />
                    </List.Item>
                  );
                }}
              />
            )}
          </Card>
        </Space>
      </Content>

      <IssueDetailsModal item={selectedItem} onClose={handleCloseModal} />
    </Layout>
  );
}

export default App;
