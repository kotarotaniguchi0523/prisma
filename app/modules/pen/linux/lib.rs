// 開発用。クラウドの Linux で画面を確かめるために、マウスの左ボタンをペンの代わりにする。
// 下書き（PencilKit）と、指の操作はない。
use super::api::pen_canvas::{Events, Implementation, Props};
use exact_linux::desktop::views::gtk::{self, prelude::*};
use std::{cell::RefCell, rc::Rc};

type Points = Rc<RefCell<Vec<(f64, f64)>>>;

pub struct PenCanvas {
    area: gtk::DrawingArea,
}

impl Implementation for PenCanvas {
    fn new(events: Events) -> Self {
        let area = gtk::DrawingArea::new();
        let points: Points = Rc::default();
        let events = Rc::new(events);
        let drag = gtk::GestureDrag::new();
        drag.connect_drag_begin({
            let (points, events) = (points.clone(), events.clone());
            move |_, x, y| {
                points.replace(vec![(x, y)]);
                events.emit_tracing(text(&points.borrow()));
            }
        });
        drag.connect_drag_update({
            let (points, events) = (points.clone(), events.clone());
            move |gesture, dx, dy| {
                let Some((x, y)) = gesture.start_point() else { return };
                points.borrow_mut().push((x + dx, y + dy));
                events.emit_tracing(text(&points.borrow()));
            }
        });
        drag.connect_drag_end(move |_, _, _| events.emit_traced(text(&points.borrow())));
        area.add_controller(drag);
        Self { area }
    }

    fn widget(&self) -> gtk::Widget {
        self.area.clone().upcast()
    }

    fn update(&mut self, _: Props) {}
}

fn text(points: &[(f64, f64)]) -> String {
    points
        .iter()
        .map(|(x, y)| format!("{x:.1},{y:.1}"))
        .collect::<Vec<_>>()
        .join(" ")
}
