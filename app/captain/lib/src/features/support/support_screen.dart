import 'package:flutter/material.dart';
import '../../core/captain_locale.dart';
import '../../core/captain_api.dart';

class SupportScreen extends StatefulWidget {
  const SupportScreen({super.key});
  @override
  State<SupportScreen> createState() => _SupportScreenState();
}

class _SupportScreenState extends State<SupportScreen> {
  final api = CaptainApi.instance;
  List<Map<String, dynamic>> tickets = [];
  String? error;
  bool loading = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!api.enabled || api.token == null) return;
    setState(() => loading = true);
    try {
      final rows = await api.supportTickets();
      if (mounted) {
        setState(
          () => tickets = rows
              .whereType<Map>()
              .map((row) => Map<String, dynamic>.from(row))
              .toList(),
        );
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _newTicket() async {
    if (!api.enabled || api.token == null) {
      setState(() => error = 'Sign in to create a support ticket.');
      return;
    }
    if (await showSupportTicketDialog(context) && mounted) {
      setState(() => error = null);
      await _load();
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const CaptainText('Help & Support')),
    body: ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const CaptainText(
          'Need help with an order or your account? Create a ticket below.',
          style: TextStyle(fontSize: 16),
        ),
        const SizedBox(height: 12),
        const Card(
          child: Padding(
            padding: EdgeInsets.all(12),
            child: CaptainText(
              'Development service: tickets are stored here, but no support team or emergency dispatch is connected. For immediate danger, use local emergency services.',
            ),
          ),
        ),
        const ExpansionTile(
          title: CaptainText('How do I receive orders?'),
          children: [
            Padding(
              padding: EdgeInsets.all(16),
              child: CaptainText(
                'Sign in, go Online from Home, and keep the app open.',
              ),
            ),
          ],
        ),
        const ExpansionTile(
          title: CaptainText('Why can’t I see an order?'),
          children: [
            Padding(
              padding: EdgeInsets.all(16),
              child: CaptainText(
                'A request may expire or another captain may accept it first.',
              ),
            ),
          ],
        ),
        const ExpansionTile(
          title: CaptainText('How are earnings shown?'),
          children: [
            Padding(
              padding: EdgeInsets.all(16),
              child: CaptainText(
                'The development API totals fees from delivered orders. Payouts are not available.',
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        FilledButton.icon(
          onPressed: _newTicket,
          icon: const Icon(Icons.add),
          label: const CaptainText('Raise a ticket'),
        ),
        const SizedBox(height: 20),
        CaptainText(
          'My tickets',
          style: Theme.of(context).textTheme.titleLarge,
        ),
        if (loading) const Center(child: CircularProgressIndicator()),
        if (!loading && tickets.isEmpty)
          const ListTile(title: CaptainText('No tickets yet')),
        for (final ticket in tickets.reversed)
          Card(
            child: ListTile(
              title: CaptainText('${ticket['subject']}'),
              subtitle: CaptainText(
                '${ticket['message']}\nStatus: ${ticket['status']}',
              ),
              isThreeLine: true,
            ),
          ),
        if (error != null)
          CaptainText(
            error!,
            style: TextStyle(color: Theme.of(context).colorScheme.error),
          ),
      ],
    ),
  );
}

Future<bool> showSupportTicketDialog(
  BuildContext context, {
  String? orderId,
}) async {
  return await showDialog<bool>(
        context: context,
        builder: (_) => _SupportTicketDialog(orderId: orderId),
      ) ??
      false;
}

class _SupportTicketDialog extends StatefulWidget {
  const _SupportTicketDialog({this.orderId});

  final String? orderId;

  @override
  State<_SupportTicketDialog> createState() => _SupportTicketDialogState();
}

class _SupportTicketDialogState extends State<_SupportTicketDialog> {
  final _subject = TextEditingController();
  final _message = TextEditingController();
  String? _reason;
  String? _error;
  bool _sending = false;

  @override
  void dispose() {
    _subject.dispose();
    _message.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_sending) return;
    final api = CaptainApi.instance;
    final orderId = widget.orderId;
    final reason = _reason;
    final note = _message.text.trim();
    if (orderId != null && reason == null) {
      setState(() => _error = 'Choose an issue.');
      return;
    }
    if (orderId == null && (_subject.text.trim().isEmpty || note.isEmpty)) {
      setState(() => _error = 'Enter a subject and message.');
      return;
    }
    if (!api.enabled || api.token == null) {
      setState(() => _error = 'Sign in to create a support ticket.');
      return;
    }

    final subject = orderId == null
        ? _subject.text.trim()
        : context.tr('Delivery issue: {id}', {'id': orderId});
    final message = reason == null
        ? note
        : [context.tr(reason), if (note.isNotEmpty) note].join('\n\n');
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await api.createSupportTicket(subject, message);
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final orderId = widget.orderId;
    return PopScope(
      canPop: !_sending,
      child: AlertDialog(
        title: CaptainText(
          orderId == null ? 'New support ticket' : 'Report an issue',
        ),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (orderId == null)
                TextField(
                  controller: _subject,
                  enabled: !_sending,
                  maxLength: 120,
                  decoration: InputDecoration(labelText: context.tr('Subject')),
                )
              else ...[
                CaptainText('Order {id}', values: {'id': orderId}),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  isExpanded: true,
                  decoration: InputDecoration(labelText: context.tr('Issue')),
                  items: [
                    for (final reason in [
                      'Pickup location closed',
                      'Customer unreachable',
                      'Other delivery issue',
                    ])
                      DropdownMenuItem(
                        value: reason,
                        child: CaptainText(reason),
                      ),
                  ],
                  onChanged: _sending
                      ? null
                      : (value) => setState(() {
                          _reason = value;
                          _error = null;
                        }),
                ),
                const SizedBox(height: 12),
              ],
              TextField(
                controller: _message,
                enabled: !_sending,
                maxLength: orderId == null ? 2000 : 1900,
                maxLines: 4,
                decoration: InputDecoration(
                  labelText: context.tr(
                    orderId == null
                        ? 'Describe the issue'
                        : 'Additional details (optional)',
                  ),
                ),
              ),
              if (_error != null)
                CaptainText(
                  _error!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: _sending ? null : () => Navigator.pop(context),
            child: const CaptainText('Cancel'),
          ),
          FilledButton(
            onPressed: _sending ? null : _submit,
            child: CaptainText(_sending ? 'Submitting\u2026' : 'Submit'),
          ),
        ],
      ),
    );
  }
}
