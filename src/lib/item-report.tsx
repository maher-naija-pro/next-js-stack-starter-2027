import { Document, Page, renderToBuffer, StyleSheet, Text, View } from '@react-pdf/renderer';

import { format, formatDate, type Locale, type Messages } from '@/i18n';
import { ITEM_STATUS_LABELS, type ItemStatus } from '@/lib/item-status';

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, color: '#171717' },
  title: { fontSize: 18, marginBottom: 4 },
  meta: { color: '#737373', marginBottom: 20 },
  row: { flexDirection: 'row', borderBottom: '1 solid #e5e5e5', paddingVertical: 6 },
  header: { color: '#737373' },
  item: { flex: 1, paddingRight: 12 },
  description: { color: '#737373', marginTop: 2 },
  status: { width: 80 },
  date: { width: 80, textAlign: 'right' },
  footer: { position: 'absolute', bottom: 20, right: 40, color: '#a3a3a3' },
});

type ReportItem = {
  id: string;
  title: string;
  description: string | null;
  status: ItemStatus;
  createdAt: Date;
};

export function renderItemReport(
  items: ReportItem[],
  { locale, messages, workspace }: { locale: Locale; messages: Messages; workspace: string },
): Promise<Buffer> {
  const t = messages.dashboard;
  return renderToBuffer(
    <Document title={t.reportTitle} language={locale}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{t.reportTitle}</Text>
        <Text style={styles.meta}>
          {workspace} · {format(t.reportGenerated, { date: formatDate(new Date(), locale) })} ·{' '}
          {format(messages.table.results, { count: items.length })}
        </Text>
        <View style={[styles.row, styles.header]} fixed>
          <Text style={styles.item}>{t.itemTitle}</Text>
          <Text style={styles.status}>{t.itemStatus}</Text>
          <Text style={styles.date}>{t.createdAt}</Text>
        </View>
        {items.map((item) => (
          <View key={item.id} style={styles.row} wrap={false}>
            <View style={styles.item}>
              <Text>{item.title}</Text>
              {item.description && <Text style={styles.description}>{item.description}</Text>}
            </View>
            <Text style={styles.status}>{t[ITEM_STATUS_LABELS[item.status]]}</Text>
            <Text style={styles.date}>{formatDate(item.createdAt, locale)}</Text>
          </View>
        ))}
        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`}
        />
      </Page>
    </Document>,
  );
}
