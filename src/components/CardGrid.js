import React, {Component} from 'react';
import Card from './../components/Card';

class CardGrid extends Component {

    constructor(props) {
        super(props);
        this.state = {
            data: [
                {
                    "thumbnail": "charo.jpeg",
                    "skillset": "Frontend Engineering",
                    "heading": "Charo",
                    "synopsis": "Automating the process of looking up and translating lyrics of French rap songs using React and Redux"
                },
                {
                    "thumbnail": "hackathon.jpeg",
                    "skillset": "Design + Development",
                    "heading": "Hackathon Journal",
                    "synopsis": "A showcase of some projects I've worked on at various hackathons, along with my experience building them"
                }
            ]
        };
    }


    render() {
        return (
            <div className="card-grid">
                <Card data={this.state.data[0]}/>
                <Card data={this.state.data[1]}/>
            </div>
        )
    }
}

export default CardGrid