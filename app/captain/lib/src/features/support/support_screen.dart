import 'package:flutter/material.dart';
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
    final subject = TextEditingController();
    final message = TextEditingController();
    final submitted = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('New support ticket'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: subject,
                maxLength: 120,
                decoration: const InputDecoration(labelText: 'Subject'),
              ),
              TextField(
                controller: message,
                maxLength: 2000,
                maxLines: 4,
                decoration: const InputDecoration(
                  labelText: 'Describe the issue',
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Submit'),
          ),
        ],
      ),
    );
    final title = subject.text.trim();
    final body = message.text.trim();
    subject.dispose();
    message.dispose();
    if (submitted != true || !mounted) return;
    if (title.isEmpty || body.isEmpty) {
      setState(() => error = 'Enter a subject and message.');
      return;
    }
    try {
      await api.createSupportTicket(title, body);
      if (mounted) {
        setState(() => error = null);
        await _load();
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Help & Support')),
    body: ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Need help with an order or your account? Create a ticket below.',
          style: TextStyle(fontSize: 16),
        ),
        const SizedBox(height: 12),
        const Card(
          child: Padding(
            padding: EdgeInsets.all(12),
            child: Text(
              'Development service: tickets are stored here, but no support team or emergency dispatch is connected. For immediate danger, use local emergency services.',
            ),
          ),
        ),
        const ExpansionTile(
          title: Text('How do I receive orders?'),
          children: [
            Padding(
              padding: EdgeInsets.all(16),
              child: Text(
                'Sign in, go Online from Home, and keep the app open.',
              ),
            ),
          ],
        ),
        const ExpansionTile(
          title: Text('Why can’t I see an order?'),
          children: [
            Padding(
              padding: EdgeInsets.all(16),
              child: Text(
                'A request may expire or another captain may accept it first.',
              ),
            ),
          ],
        ),
        const ExpansionTile(
          title: Text('How are earnings shown?'),
          children: [
            Padding(
              padding: EdgeInsets.all(16),
              child: Text(
                'The development API totals fees from delivered orders. Payouts are not available.',
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        FilledButton.icon(
          onPressed: _newTicket,
          icon: const Icon(Icons.add),
          label: const Text('Raise a ticket'),
        ),
        const SizedBox(height: 20),
        Text('My tickets', style: Theme.of(context).textTheme.titleLarge),
        if (loading) const Center(child: CircularProgressIndicator()),
        if (!loading && tickets.isEmpty)
          const ListTile(title: Text('No tickets yet')),
        for (final ticket in tickets.reversed)
          Card(
            child: ListTile(
              title: Text('${ticket['subject']}'),
              subtitle: Text(
                '${ticket['message']}\nStatus: ${ticket['status']}',
              ),
              isThreeLine: true,
            ),
          ),
        if (error != null)
          Text(
            error!,
            style: TextStyle(color: Theme.of(context).colorScheme.error),
          ),
      ],
    ),
  );
}
