import 'package:flutter/material.dart';
import 'package:uuid/uuid.dart';
import '../models/care_record.dart';
import '../services/firestore_service.dart';

class PoopScreen extends StatefulWidget {
  const PoopScreen({super.key});
  @override
  State<PoopScreen> createState() => _PoopScreenState();
}

class _PoopScreenState extends State<PoopScreen> {
  final _fs = FirestoreService();
  final _noteCtrl = TextEditingController();
  String _shape = '普通';
  String _color = '普通（茶色）';
  bool _saving = false;

  final _shapes = ['普通', '軟便', '下痢', '硬い', '細長い', '丸い'];
  final _colors = ['普通（茶色）', '黒い', '白っぽい', '赤い', '緑っぽい'];

  Future<void> _save() async {
    final h = await _fs.getHamster();
    if (h == null) return;
    setState(() => _saving = true);
    final now = DateTime.now();
    final dk = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    var record = await _fs.getCareByDate(h.id, dk);
    record ??= CareRecord(id: const Uuid().v4(), date: now);
    record.poopNote = '形: $_shape / 色: $_color'
        '${_noteCtrl.text.isNotEmpty ? ' / ${_noteCtrl.text}' : ''}';
    await _fs.saveCare(h.id, record);
    setState(() => _saving = false);
    _noteCtrl.clear();
    if (mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('うんち記録を保存しました 💩')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5EFE6),
      appBar: AppBar(
        title: const Text('うんちチェック'),
        backgroundColor: const Color(0xFFF5EFE6),
        elevation: 0,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('💩 今日のうんち',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
            const SizedBox(height: 16),
            Card(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              elevation: 0,
              color: Colors.white,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('形状', style: TextStyle(fontWeight: FontWeight.bold)),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      children: _shapes.map((s) => ChoiceChip(
                        label: Text(s),
                        selected: _shape == s,
                        onSelected: (_) => setState(() => _shape = s),
                        selectedColor: const Color(0xFFB5651D),
                        labelStyle: TextStyle(color: _shape == s ? Colors.white : null),
                      )).toList(),
                    ),
                    const SizedBox(height: 16),
                    const Text('色', style: TextStyle(fontWeight: FontWeight.bold)),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      children: _colors.map((c) => ChoiceChip(
                        label: Text(c),
                        selected: _color == c,
                        onSelected: (_) => setState(() => _color = c),
                        selectedColor: const Color(0xFFB5651D),
                        labelStyle: TextStyle(color: _color == c ? Colors.white : null),
                      )).toList(),
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      controller: _noteCtrl,
                      decoration: InputDecoration(
                        labelText: 'メモ（任意）',
                        hintText: '気になること等',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      maxLines: 2,
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _saving ? null : _save,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFFB5651D),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                child: _saving
                    ? const CircularProgressIndicator(color: Colors.white)
                    : const Text('記録する', style: TextStyle(fontSize: 16)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
