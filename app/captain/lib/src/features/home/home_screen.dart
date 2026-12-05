import 'package:flutter/material.dart';

class CaptainHomeScreen extends StatelessWidget {
  const CaptainHomeScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Captain')),
    body: const Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.navigation, size: 64),
          SizedBox(height: 16),
          Text('Welcome to Captain'),
        ],
      ),
    ),
  );
}
