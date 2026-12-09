import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import '../../core/captain_locale.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/captain_api.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final api = CaptainApi.instance;
  final name = TextEditingController();
  final email = TextEditingController();
  final city = TextEditingController();
  Map<String, dynamic>? profile;
  String? photoData;
  bool saving = false;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!api.enabled || api.token == null) return;
    try {
      final data = await api.profile();
      if (!mounted || data == null) return;
      setState(() {
        profile = data;
        name.text = '${data['name'] ?? ''}';
        email.text = '${data['email'] ?? ''}';
        city.text = '${data['city'] ?? ''}';
        photoData = data['photoData'] as String?;
      });
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    }
  }

  Uint8List? get photoBytes {
    final value = photoData;
    if (value == null) return null;
    try {
      return base64Decode(value.split(',').last);
    } catch (_) {
      return null;
    }
  }

  Future<void> _choosePhoto() async {
    try {
      final selected = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        maxWidth: 512,
        maxHeight: 512,
        imageQuality: 70,
        requestFullMetadata: false,
      );
      if (selected == null) return;
      final bytes = await selected.readAsBytes();
      if (bytes.length > 256000) {
        throw const FormatException('Choose a photo smaller than 256 KB.');
      }
      final type =
          bytes.length >= 8 &&
              bytes[0] == 137 &&
              bytes[1] == 80 &&
              bytes[2] == 78 &&
              bytes[3] == 71
          ? 'png'
          : bytes.length >= 3 &&
                bytes[0] == 0xff &&
                bytes[1] == 0xd8 &&
                bytes[2] == 0xff
          ? 'jpeg'
          : bytes.length >= 12 &&
                String.fromCharCodes(bytes.sublist(0, 4)) == 'RIFF' &&
                String.fromCharCodes(bytes.sublist(8, 12)) == 'WEBP'
          ? 'webp'
          : null;
      if (type == null) {
        throw const FormatException('Choose a JPEG, PNG, or WebP image.');
      }
      if (mounted) {
        setState(() {
          photoData = 'data:image/$type;base64,${base64Encode(bytes)}';
          error = null;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(
          () => error = e.toString().replaceFirst('FormatException: ', ''),
        );
      }
    }
  }

  Future<void> _save() async {
    if (saving || !api.enabled || api.token == null) return;
    if (name.text.trim().length < 2 || city.text.trim().isEmpty) {
      setState(() => error = 'Enter your name and city.');
      return;
    }
    if (email.text.trim().isNotEmpty &&
        !RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(email.text.trim())) {
      setState(() => error = 'Enter a valid email address.');
      return;
    }
    setState(() {
      saving = true;
      error = null;
    });
    try {
      final updated = await api.updateProfile({
        'name': name.text.trim(),
        'email': email.text.trim().isEmpty ? null : email.text.trim(),
        'city': city.text.trim(),
        'photoData': photoData,
      });
      if (mounted) {
        setState(() => profile = updated);
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: CaptainText('Profile saved')));
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  @override
  void dispose() {
    name.dispose();
    email.dispose();
    city.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const CaptainText('My Profile')),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        if (!api.enabled || api.token == null)
          const CaptainText(
            'Sign in with the Captain API to edit your profile.',
          ),
        Center(
          child: CircleAvatar(
            radius: 48,
            backgroundImage: photoBytes == null
                ? null
                : MemoryImage(photoBytes!),
            child: photoBytes == null
                ? const Icon(Icons.person, size: 48)
                : null,
          ),
        ),
        TextButton.icon(
          onPressed: api.enabled && api.token != null ? _choosePhoto : null,
          icon: const Icon(Icons.photo_library_outlined),
          label: const CaptainText('Change photo'),
        ),
        if (photoData != null)
          TextButton(
            onPressed: () => setState(() => photoData = null),
            child: const CaptainText('Remove photo'),
          ),
        const SizedBox(height: 12),
        TextField(
          controller: name,
          decoration: InputDecoration(
            labelText: context.tr('Full name'),
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 14),
        TextField(
          controller: email,
          keyboardType: TextInputType.emailAddress,
          decoration: InputDecoration(
            labelText: context.tr('Email'),
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 14),
        TextField(
          controller: city,
          decoration: InputDecoration(
            labelText: context.tr('City'),
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 10),
        CaptainText(
          'Phone: {phone} (contact support to change)',
          values: {'phone': '${profile?['phone'] ?? '—'}'},
          style: Theme.of(context).textTheme.bodySmall,
        ),
        if (error != null)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: CaptainText(
              error!,
              style: TextStyle(color: Theme.of(context).colorScheme.error),
            ),
          ),
        const SizedBox(height: 18),
        FilledButton(
          onPressed: saving || !api.enabled || api.token == null ? null : _save,
          child: CaptainText(saving ? 'Saving...' : 'Save profile'),
        ),
        const Divider(height: 36),
        ListTile(
          leading: const Icon(Icons.settings_outlined),
          title: const CaptainText('Settings & account'),
          onTap: () => Navigator.pushNamed(context, '/settings'),
        ),
        ListTile(
          leading: const Icon(Icons.support_agent),
          title: const CaptainText('Help & support'),
          onTap: () => Navigator.pushNamed(context, '/support'),
        ),
      ],
    ),
  );
}
