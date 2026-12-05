import 'package:flutter/material.dart';

class MedicalHomeScreen extends StatelessWidget {
  const MedicalHomeScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Medical')),
    body: const Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.medical_services, size: 64),
          SizedBox(height: 16),
          Text('Welcome to Medical'),
        ],
      ),
    ),
  );
}
