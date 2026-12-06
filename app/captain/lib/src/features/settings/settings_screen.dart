import 'package:flutter/material.dart';
import '../../core/captain_api.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});
  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final api = CaptainApi.instance;
  bool notifications = true;
  bool busy = false;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!api.enabled || api.token == null) return;
    try {
      final data = await api.settings();
      if (mounted && data != null) {
        setState(() => notifications = data['notifications'] == true);
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    }
  }

  Future<void> _setNotifications(bool value) async {
    setState(() {
      notifications = value;
      error = null;
    });
    if (!api.enabled || api.token == null) return;
    try {
      await api.updateSettings({'notifications': value});
    } catch (e) {
      if (mounted) {
        setState(() {
          notifications = !value;
          error = e.toString();
        });
      }
    }
  }

  Future<void> _deleteAccount() async {
    if (!api.enabled || api.token == null || busy) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete account?'),
        content: const Text(
          'This removes your profile, photo, support tickets, and sessions from this development service. It cannot be undone. Active deliveries must be resolved first.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Delete account'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await api.deleteAccount();
      if (mounted) {
        Navigator.of(context).pushNamedAndRemoveUntil('/login', (_) => false);
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> _logout() async {
    if (busy) return;
    setState(() => busy = true);
    try {
      if (api.enabled && api.token != null) {
        await api.request('POST', '/auth/logout');
      }
      api.token = null;
      api.currentOrderId = null;
      if (mounted) {
        Navigator.of(context).pushNamedAndRemoveUntil('/login', (_) => false);
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          error = e.toString();
          busy = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Settings')),
    body: ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SwitchListTile(
          title: const Text('Notifications'),
          subtitle: const Text('Save your notification preference'),
          value: notifications,
          onChanged: _setNotifications,
        ),
        const ListTile(
          leading: Icon(Icons.map_outlined),
          title: Text('Navigation'),
          subtitle: Text('Google Maps'),
        ),
        ListTile(
          leading: const Icon(Icons.privacy_tip_outlined),
          title: const Text('Privacy policy'),
          onTap: () => Navigator.pushNamed(context, '/privacy'),
        ),
        ListTile(
          leading: const Icon(Icons.info_outline),
          title: const Text('Disclaimer'),
          onTap: () => Navigator.pushNamed(context, '/disclaimer'),
        ),
        ListTile(
          leading: const Icon(Icons.support_agent),
          title: const Text('Help & support'),
          onTap: () => Navigator.pushNamed(context, '/support'),
        ),
        if (error != null)
          Padding(
            padding: const EdgeInsets.all(12),
            child: Text(
              error!,
              style: TextStyle(color: Theme.of(context).colorScheme.error),
            ),
          ),
        const Divider(),
        ListTile(
          leading: const Icon(Icons.logout),
          title: const Text('Log out'),
          onTap: _logout,
        ),
        ListTile(
          leading: const Icon(Icons.delete_forever_outlined, color: Colors.red),
          title: const Text(
            'Delete account',
            style: TextStyle(color: Colors.red),
          ),
          onTap: busy || !api.enabled || api.token == null ? null : _deleteAccount,
        ),
      ],
    ),
  );
}
